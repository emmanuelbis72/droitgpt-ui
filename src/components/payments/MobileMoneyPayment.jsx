import React, { useEffect, useMemo, useRef, useState } from "react";
import { isInstalled } from "../../services/docgptDirect.js";
import {
  clearStoredPayment,
  fetchPaymentConfig,
  fetchPaymentStatus,
  getStoredPayment,
  recoverPaymentByPhone,
  saveStoredPayment,
  startMobileMoneyPayment,
  startCardPayment,
} from "../../services/paymentsApi.js";

const STATUS_LABELS = {
  pending: "En attente de validation",
  paid: "Paiement confirmé",
  failed: "Paiement échoué",
  unknown: "Statut à vérifier",
};

function formatMoney(amount, currency) {
  if (!amount) return "Prix non configuré";
  try {
    return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(amount) + ` ${currency || "CDF"}`;
  } catch {
    return `${amount} ${currency || "CDF"}`;
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeCheckoutUrl(raw) {
  try { const url = new URL(raw); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; }
  catch { return ""; }
}

export default function MobileMoneyPayment({
  apiBase,
  documentType,
  disabled = false,
  variant = "light",
  resetSignal = 0,
  openSignal = 0,
  onPaymentReady,
  onRequirementChange,
  launcherTitle,
  launcherHint = "Cliquez ici pour payer ou vérifier votre transaction.",
  paidMessage = "Paiement confirmé. Vous pouvez lancer la génération.",
  className = "",
}) {
  const [config, setConfig] = useState(null);
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState("mobile_money");
  const [payment, setPayment] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [starting, setStarting] = useState(false);
  const [checking, setChecking] = useState(false);
  const activeCheck = useRef(null);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const docConfig = config?.documents?.[documentType] || null;
  const requiresPayment = config?.requiresPayment !== false;
  const cardAvailable = config?.methods?.card === true;
  const useCard = cardAvailable && method === "card";
  const isDark = variant === "dark";

  const shell = isDark
    ? "border-white/10 bg-slate-950/50 text-slate-50 hover:bg-slate-900/70"
    : "border-slate-200 bg-white text-slate-900 hover:bg-slate-50";
  const muted = isDark ? "text-slate-300" : "text-slate-600";
  const readyOrderNumber = useMemo(() => {
    return config?.configured && payment?.status === "paid" && !payment?.consumedAt ? payment.orderNumber : "";
  }, [payment, config?.configured]);

  useEffect(() => {
    let alive = true;
    setLoadingConfig(true);
    onRequirementChange?.(true);
    onPaymentReady?.("");
    fetchPaymentConfig(apiBase)
      .then((data) => {
        if (!alive) return;
        setConfig(data);
        const required = data?.requiresPayment !== false;
        onRequirementChange?.(required);
        if (!required) onPaymentReady?.("");
      })
      .catch((err) => {
        if (!alive) return;
        setError(String(err?.message || err));
        onRequirementChange?.(true);
        setConfig(null);
        onPaymentReady?.("");
      })
      .finally(() => {
        if (alive) setLoadingConfig(false);
      });
    return () => {
      alive = false;
    };
  }, [apiBase, onRequirementChange, onPaymentReady]);

  useEffect(() => {
    const stored = getStoredPayment(documentType);
    if (stored?.orderNumber) setPayment({ ...stored, status: "unknown", verificationRequired: false });
    else setPayment(null);
  }, [documentType]);

  useEffect(() => {
    if (!resetSignal) return;
    setPayment(null);
    setModalOpen(false);
    onPaymentReady?.("");
  }, [resetSignal]);

  useEffect(() => {
    if (!openSignal || !requiresPayment) return;
    setModalOpen(true);
  }, [openSignal, requiresPayment]);

  useEffect(() => {
    onPaymentReady?.(readyOrderNumber);
  }, [readyOrderNumber]);

  useEffect(() => {
    if (!requiresPayment || !payment?.orderNumber || payment.verificationRequired ||
        !["pending", "unknown"].includes(payment.status)) return;
    let cancelled = false;

    async function poll() {
      while (!cancelled) {
        await wait(4000);
        if (cancelled) return;
        const next = await checkStatus(payment.orderNumber, { silent: true });
        if (next?.verificationRequired) return;
      }
    }

    const resume = () => {
      if (!cancelled && !document.hidden && navigator.onLine) void checkStatus(payment.orderNumber, { silent: true });
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("docgpt:resume", resume);
    window.addEventListener("online", resume);
    void poll();
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("docgpt:resume", resume);
      window.removeEventListener("online", resume);
    };
  }, [requiresPayment, payment?.orderNumber, payment?.status, payment?.verificationRequired]);

  async function checkStatus(orderNumber = payment?.orderNumber, options = {}) {
    if (!orderNumber || activeCheck.current === orderNumber) return null;
    activeCheck.current = orderNumber;
    if (!options.silent) setError("");
    setChecking(true);
    try {
      const data = await fetchPaymentStatus(apiBase, orderNumber);
      const next = data?.payment || null;
      if (next?.orderNumber === orderNumber && activeCheck.current === orderNumber) {
        setPayment(next);
        saveStoredPayment(documentType, next);
        if (next.status === "paid") {
          setError("");
          setModalOpen(false);
        }
      }
      return next;
    } catch (err) {
      if (!options.silent) setError(String(err?.message || err));
      return null;
    } finally {
      if (activeCheck.current === orderNumber) {
        activeCheck.current = null;
        setChecking(false);
      }
    }
  }

  async function recoverPayment() {
    if (checking || starting || !phone.trim()) return;
    setChecking(true);
    setError("");
    try {
      const { payment: found } = await recoverPaymentByPhone(apiBase, { documentType, phone });
      if (!found?.orderNumber || found.consumedAt || found.status !== "paid" || found.verificationRequired) {
        throw new Error("Paiement non confirmé. Contactez le support avant de repayer.");
      }
      saveStoredPayment(documentType, found);
      setPayment(found);
      setModalOpen(false);
    } catch (err) {
      setError(String(err?.message || err));
    } finally {
      setChecking(false);
    }
  }

  async function startPayment() {
    if (starting || checking) return;
    setError("");
    setStarting(true);
    try {
      const data = await (useCard ? startCardPayment : startMobileMoneyPayment)(apiBase, {
        documentType,
        phone,
        expectedAmount: docConfig?.amount,
        expectedCurrency: docConfig?.currency,
      });
      const next = data?.payment;
      if (!next?.orderNumber) throw new Error("Numéro de commande manquant dans la réponse FlexPay.");
      setPayment(next);
      saveStoredPayment(documentType, next);
    } catch (err) {
      setError(String(err?.message || err));
    } finally {
      setStarting(false);
    }
  }

  function resetPayment() {
    if (payment?.orderNumber && !payment.consumedAt && payment.status !== "failed" &&
        !window.confirm("Cette commande peut encore être débitée ou avoir déjà été payée. Vérifiez son statut avant de repayer. Retirer quand même la commande du formulaire ?")) return;
    activeCheck.current = null;
    clearStoredPayment(documentType);
    setPayment(null);
    onPaymentReady?.("");
  }

  if (loadingConfig) {
    return (
      <div className={`rounded-2xl border p-4 ${shell} ${className}`}>
        <div className={`text-sm ${muted}`}>Vérification des moyens de paiement...</div>
      </div>
    );
  }

  if (!requiresPayment) return null;

  const review = payment?.verificationRequired;
  const statusBadge = payment?.consumedAt ? "Paiement déjà utilisé" : review ? "Vérification requise" : payment?.status ? STATUS_LABELS[payment.status] || payment.status : "Paiement à effectuer";
  const amount = formatMoney(payment?.amount ?? docConfig?.amount, payment?.currency || docConfig?.currency || config?.currency);
  const checkoutUrl = safeCheckoutUrl(payment?.checkoutUrl);

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={`w-full rounded-2xl border p-4 text-left shadow-sm transition ${shell} ${className}`}
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-sm font-semibold">{launcherTitle || (cardAvailable ? "Paiement Mobile Money ou Visa" : "Paiement Mobile Money")}</div>
            <div className={`mt-1 text-sm ${muted}`}>
              {docConfig?.label || "Document premium"} : {amount}
            </div>
            <div className={`mt-1 text-xs ${muted}`}>{launcherHint}</div>
          </div>
          <span
            className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${
              payment?.status === "paid"
                ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                : payment?.status === "failed"
                  ? "border border-rose-400/30 bg-rose-500/15 text-rose-300"
                  : "border border-amber-400/30 bg-amber-500/15 text-amber-300"
            }`}
          >
            {statusBadge}
          </span>
        </div>
      </button>

      {modalOpen ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 px-4 py-6 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-label="Paiement du document" className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border p-5 shadow-2xl ${isDark ? "border-white/10 bg-slate-950 text-slate-50" : "border-slate-200 bg-white text-slate-900"}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">Paiement sécurisé</div>
                <h2 className="mt-1 text-xl font-semibold">{payment?.orderNumber ? statusBadge : cardAvailable ? "Choisissez votre paiement" : "Payer par Mobile Money"}</h2>
                <p className={`mt-1 text-sm ${muted}`}>
                  {docConfig?.label || "Document premium"} - {amount}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={`rounded-xl border px-3 py-2 text-sm font-semibold ${isDark ? "border-white/10 text-slate-300" : "border-slate-200 text-slate-600"}`}
              >
                Fermer
              </button>
            </div>

            {!config?.configured ? (
              <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                Le paiement est temporairement indisponible. Réessayez plus tard ou contactez le support.
              </div>
            ) : null}

            {payment?.orderNumber ? (
              <div className={`mt-5 rounded-2xl border px-4 py-4 text-sm ${isDark ? "border-white/10 bg-white/5" : "border-slate-200 bg-slate-50"}`}>
                <div className="font-medium">{payment.method === "card" ? (cardAvailable ? "Paiement Visa enregistré" : "Paiement enregistré") : "Paiement Mobile Money enregistré"}</div>
                <div className={`mt-1 ${muted}`}>
                  {payment.consumedAt
                    ? "Ce paiement est deja affecte a un document. Consultez vos documents ou contactez le support si le fichier est indisponible."
                    : review
                    ? "La confirmation FlexPaie ne correspond pas à cette commande. Ne payez pas à nouveau. Vérifiez le statut ou contactez le support DroitGPT avec la référence ci-dessous."
                    : payment.status === "paid"
                    ? paidMessage
                    : payment.status === "failed"
                      ? "Transaction non aboutie. Si vous avez été débité, vérifiez le statut ou contactez le support sans repayer."
                      : payment.method === "card"
                        ? cardAvailable ? (isInstalled ? "Payez dans votre navigateur, puis revenez dans DOCGPT. L’application vérifiera le paiement." : "Ouvrez la page sécurisée FlexPaie pour payer par Visa. Cette page DroitGPT reste ouverte et conserve votre formulaire.")
                          : "Vérifiez le statut de cette transaction avant d'effectuer un nouveau paiement."
                        : "Validez le push Mobile Money sur votre téléphone, puis vérifiez le statut."}
                </div>
                {review && <div role="alert" className="mt-3 break-all font-semibold">Référence : {payment.reference || payment.orderNumber}</div>}
                {!review && cardAvailable && payment.method === "card" && checkoutUrl && payment.status !== "paid" && !payment.consumedAt ? (
                  <a href={checkoutUrl} target="_blank" rel="noopener noreferrer"
                    className="mt-4 inline-block rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white">
                    {isInstalled ? "Ouvrir FlexPaie dans le navigateur" : "Ouvrir le paiement Visa (nouvel onglet)"}
                  </a>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => checkStatus(payment.orderNumber)}
                    disabled={checking || disabled}
                    className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 disabled:opacity-60"
                  >
                    {checking ? "Vérification..." : "Vérifier le statut"}
                  </button>
                  <button
                    type="button"
                    onClick={resetPayment}
                    disabled={disabled || checking || review}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-60 ${
                      isDark ? "border-white/10 text-slate-300" : "border-slate-200 text-slate-600"
                    }`}
                  >
                    Nouveau paiement
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {cardAvailable ? <div role="group" aria-label="Moyen de paiement" className="flex gap-2">
                  <button type="button" aria-pressed={method === "mobile_money"} disabled={starting}
                    onClick={() => setMethod("mobile_money")}
                    className={`flex-1 rounded-xl border px-3 py-3 text-sm font-semibold ${method === "mobile_money" ? "border-emerald-500 bg-emerald-500/15" : "border-slate-400/30"}`}>
                    Mobile Money
                  </button>
                    <button type="button" aria-pressed={method === "card"} disabled={starting || !config?.methods?.card}
                      onClick={() => setMethod("card")}
                      className={`flex-1 rounded-xl border px-3 py-3 text-sm font-semibold disabled:opacity-50 ${method === "card" ? "border-emerald-500 bg-emerald-500/15" : "border-slate-400/30"}`}>
                      Carte Visa
                    </button>
                </div> : null}
                {!useCard ? (
                <label className="block text-sm font-medium">
                  Numéro Mobile Money
                  <span className={`mt-1 block text-xs font-normal ${muted}`}>
                    Le préfixe pays 243 est ajouté automatiquement. Entrez le numéro local sans zéro initial, par exemple 997123456.
                  </span>
                  <div className="mt-2 flex overflow-hidden rounded-xl border border-emerald-400/30">
                    <span className={`flex items-center px-3 text-sm font-semibold ${isDark ? "bg-emerald-500/10 text-emerald-200" : "bg-emerald-50 text-emerald-800"}`}>
                      243
                    </span>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      disabled={disabled || starting || !config?.configured}
                      className={`w-full px-3 py-3 text-sm outline-none ${isDark ? "bg-slate-950/70 text-slate-50 placeholder:text-slate-500" : "bg-white text-slate-900 placeholder:text-slate-400"}`}
                      placeholder="997123456"
                      inputMode="numeric"
                    />
                  </div>
                </label>
                ) : (
                  <p className={`text-sm ${muted}`}>Les coordonnées de votre carte sont saisies uniquement sur la page sécurisée de FlexPaie. DroitGPT ne les reçoit pas.</p>
                )}
                <button
                  type="button"
                  onClick={startPayment}
                  disabled={disabled || starting || checking || (!useCard && !phone.trim()) || !config?.configured || !docConfig?.configured}
                  className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 disabled:opacity-60"
                >
                  {starting ? "Préparation du paiement..." : useCard ? "Préparer le paiement Visa" : "Effectuer le paiement par Mobile Money"}
                </button>
                {!useCard && phone.trim() && (
                  <button type="button" onClick={recoverPayment} disabled={disabled || starting || checking}
                    className="w-full rounded-xl border border-emerald-500/50 px-4 py-3 text-sm font-semibold disabled:opacity-60">
                    {checking ? "Vérification…" : "Déjà débité ? Retrouver mon paiement sans repayer"}
                  </button>
                )}
              </div>
            )}

            {error ? <div role="alert" className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</div> : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
