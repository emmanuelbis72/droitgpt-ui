import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchPaymentStatus, getCardPayment, saveStoredPayment } from "../services/paymentsApi.js";

const MODULE_PATHS = {
  businessplan: "/bp", businessplan_pack: "/bp", memoire: "/memoire", ngo_project: "/ong",
  grants_management: "/grants", funding_application: "/candidature-financement", excel_app: "/excel-apps", legal_document: "/generate",
};

export default function PaymentReturnPage() {
  const [params] = useSearchParams();
  const reference = params.get("reference") || "";
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    let timer;
    const stored = getCardPayment(reference);
    if (!stored?.orderNumber || stored.reference !== reference) {
      setChecking(false);
      setError("Retrouvez le paiement dans l’onglet DroitGPT resté ouvert. Si vous avez changé de navigateur, contactez le support avec votre référence, sans repayer.");
      return;
    }
    async function check() {
      setChecking(true);
      try {
        // The return URL and its outcome parameter never prove a successful payment.
        const data = await fetchPaymentStatus(undefined, stored.orderNumber);
        if (!active) return;
        const verified = data.payment;
        if (!verified || verified.reference !== reference) throw new Error("Transaction introuvable.");
        setPayment(verified);
        saveStoredPayment(verified.documentType, verified);
        if (verified.verificationRequired) {
          setError("La confirmation ne correspond pas à la commande. Ne repayez pas. Vérifiez le statut ou contactez le support DroitGPT avec la référence affichée.");
          return;
        }
        setError("");
        if (["pending", "unknown"].includes(verified.status)) timer = setTimeout(check, 5000);
      } catch (err) {
        if (active) setError(err.message || "Vérification indisponible. Ne lancez pas un second paiement.");
      } finally {
        if (active) setChecking(false);
      }
    }
    void check();
    return () => { active = false; clearTimeout(timer); };
  }, [reference, retry]);

  const paid = payment?.status === "paid";
  const title = paid ? "Paiement confirmé" : payment?.status === "failed" ? "Paiement non abouti" : "Vérification du paiement";
  return (
    <main className="mx-auto max-w-2xl px-5 py-16 text-slate-100">
      <div className="rounded-3xl border border-white/10 bg-slate-900 p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-4 text-slate-300">{paid
          ? payment.consumedAt ? "Ce paiement est déjà affecté à votre document. Retrouvez-le dans vos documents."
            : "Vous pouvez revenir dans l’onglet DroitGPT initial pour poursuivre la génération avec votre formulaire."
          : "Seule la confirmation reçue de FlexPaie autorise la génération. En cas de débit, vérifiez le statut avant de payer à nouveau."}</p>
        {reference ? <p className="mt-4 break-all text-sm text-slate-400">Référence : {reference}</p> : null}
        {error ? <p role="alert" className="mt-4 text-amber-300">{error}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" disabled={checking} onClick={() => setRetry((value) => value + 1)}
            className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold disabled:opacity-50">
            {checking ? "Vérification…" : "Vérifier le statut"}
          </button>
          <Link to={payment?.consumedAt ? "/documents" : MODULE_PATHS[payment?.documentType || params.get("documentType")] || "/documents"}
            className="rounded-xl border border-white/20 px-4 py-3">Revenir à DroitGPT</Link>
        </div>
      </div>
    </main>
  );
}
