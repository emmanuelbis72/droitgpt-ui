import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import MobileMoneyPayment from "../components/payments/MobileMoneyPayment.jsx";
import ExistingPaymentRecovery from "../components/payments/ExistingPaymentRecovery.jsx";
import ServicePrice from "../components/payments/ServicePrice.jsx";
import { clearStoredPayment } from "../services/paymentsApi.js";
import {
  downloadGeneratedDocument,
  updateGeneratedDocument,
  upsertGeneratedDocument,
  readResponseError,
} from "../services/generatedDocuments.js";
import { generationHeaders, getGenerationUserIdentity } from "../utils/generationClient.js";

const BASE = (import.meta.env.VITE_BP_API_BASE || "https://businessplan-v9yy.onrender.com").replace(/\/$/, "");
const URL_BASE = BASE + "/generate-excel-app";
const examples = {
  "Mes colonnes":
    "Suivi de production agricole\nColonnes : Date, Parcelle, Culture [Maïs|Manioc|Riz], Quantité, Prix, Ventes = Quantité * Prix, Coût, Marge = Ventes - Coût",
  Pharmacie:
    "Je gère une pharmacie. Je veux suivre les lots, les dates de péremption, les entrées et ventes, avec une alerte de réapprovisionnement et la valeur du stock par famille.",
  École:
    "Je dirige une école. Suivre les frais par élève et par classe, les paiements échelonnés avec reçu, le reste à payer et le taux de recouvrement.",
  Boutique:
    "Je tiens une boutique. Je veux suivre achats, stock par référence, ventes, seuils d’alerte et chiffre d’affaires par mode de paiement.",
  ONG: "Je coordonne une ONG. Comparer budget et dépenses par activité, afficher les soldes disponibles et le taux d’exécution.",
  Cabinet:
    "Je suis avocat. Je veux gérer les dossiers, les échéances, les honoraires et les versements, et voir les soldes par statut.",
  Caisse:
    "Je tiens la caisse d’un restaurant. Je veux saisir recettes et dépenses par catégorie et par mode de paiement et suivre le solde net.",
};
const fieldStyle =
  "mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100";
const primary =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50";
const blank = {
  prompt: "",
  lang: "fr",
  appName: "",
  currency: "USD",
  rows: 500,
  protect: true,
  year: new Date().getFullYear(),
};
const warning =
  "Consultez Mes documents avant de réessayer. Si vous avez été débité, ne payez pas une deuxième fois.";

function resume(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved?.preview?.expiresAt > Date.now()) return saved;
  } catch {
    /* Private browsing may block local storage. */
  }
  return null;
}

function Design({ preview }) {
  const { design: d, source } = preview;
  return (
    <section aria-label="Aperçu du classeur" className="mt-6 space-y-5">
      {source === "profile" && (
        <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950">
          L’IA sur mesure est indisponible. Voici un modèle métier standard, pas une réponse personnalisée.
          Vérifiez les fonctions incluses avant de payer.
        </p>
      )}
      <div className="overflow-hidden break-words rounded-2xl border border-slate-200 bg-white">
        <div className="bg-[#102b36] p-5 text-white">
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-200">
            {source === "profile"
              ? "Modèle métier"
              : source === "columns"
                ? "Vos colonnes · Sans IA"
                : "Aperçu personnalisé"}{" "}
            · {d.app.currency}
          </div>
          <h2 className="mt-2 break-words text-2xl font-bold">{d.app.name}</h2>
          <p className="mt-2 text-sm text-slate-200">{d.purpose}</p>
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {d.metrics.map((m, i) => (
              <div key={i} className="rounded-lg bg-white/10 p-3 text-sm font-semibold">
                <span className="mr-2 text-emerald-300">{String(i + 1).padStart(2, "0")}</span>
                {m.label}
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm">Graphique : {d.chart.title}</p>
        </div>
        {d.tables.map((t, i) => (
          <details key={t.id} open={i === 0} className="border-b border-slate-200 px-5 py-4">
            <summary className="cursor-pointer font-bold">
              {t.name} <span className="ml-2 text-xs font-medium text-slate-500">{t.fields.length} colonnes</span>
            </summary>
            <p className="mt-2 text-sm text-slate-600">{t.help}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {t.fields.map((f) => (
                <span
                  key={f.id}
                  className={
                    f.op
                      ? "rounded-md bg-emerald-50 px-2 py-1 text-xs text-emerald-900"
                      : "rounded-md bg-sky-50 px-2 py-1 text-xs text-sky-900"
                  }
                >
                  {f.op && "ƒ · "}
                  {f.label}
                  {f.options && " ▾"}
                </span>
              ))}
            </div>
            {t.fields
              .filter((f) => f.options)
              .map((f) => (
                <p key={f.id} className="mt-2 text-sm text-sky-900">
                  <strong>{f.label}</strong> : {f.options.join(" · ")}
                </p>
              ))}
            <ul className="mt-3 space-y-1 text-sm text-slate-700">
              {t.fields
                .filter((f) => f.op)
                .map((f) => {
                  const labels = f.args.map((key) => {
                    const [a, b] = key.split(".");
                    const target = b ? d.tables.find((table) => table.id === a) : t;
                    return (
                      (b ? target.name + " / " : "") + target.fields.find((field) => field.id === (b || a)).label
                    );
                  });
                  const operator = { add: "+", sub: "−", mul: "×", div: "÷", below: "≤", days: "−" }[f.op];
                  return (
                    <li key={f.id}>
                      <strong>{f.label}</strong> :{" "}
                      {operator
                        ? labels.join(" " + operator + " ")
                        : (f.op === "sumBy" ? "cumul de " : "recherche de ") + labels[2] + " par " + labels[0]}
                    </li>
                  );
                })}
            </ul>
          </details>
        ))}
        <p className="p-5 text-xs leading-5 text-slate-600">
          Bleu : saisie · Vert : calcul automatique · ▾ : liste déroulante. {d.app.rows || 500} lignes par
          registre. Fiche imprimable et contrôles inclus.{" "}
          {d.tables.some((t) => t.fields.some((f) => f.type === "date" && !f.op))
            ? "Suivi mensuel par année. "
            : ""}
          {d.app.protect !== false ? "Formules protégées sans mot de passe. " : "Formules modifiables. "} Les
          données sont à saisir par vos soins. Guide et listes inclus.
        </p>
      </div>
    </section>
  );
}

export default function ExcelAppsPage() {
  const key = "docgpt:excel:v3:" + getGenerationUserIdentity().key;
  const [saved] = useState(() => resume(key));
  const [form, setForm] = useState(saved?.form || blank);
  const [preview, setPreview] = useState(saved?.preview || null);
  const [job, setJob] = useState(null);
  const [phase, setPhase] = useState("idle");
  const [error, setError] = useState("");
  const [order, setOrder] = useState("");
  const [required, setRequired] = useState(true);
  const [open, setOpen] = useState(0);
  const [reset, setReset] = useState(0);
  const [auto, setAuto] = useState(false);
  const [approved, setApproved] = useState(false);
  const [retry, setRetry] = useState(0);
  const lock = useRef(false);
  const busy = ["designing", "starting", "queued", "running", "downloading"].includes(phase);
  function edit(patch) {
    setAuto(false);
    setApproved(false);
    setPreview(null);
    setError("");
    setPhase("idle");
    setForm((prev) => ({ ...prev, ...patch }));
    try {
      sessionStorage.removeItem(key);
    } catch {}
  }
  async function plan(e) {
    e.preventDefault();
    if (lock.current || form.prompt.trim().length < 20) return;
    lock.current = true;
    setError("");
    setPhase("designing");
    try {
      const res = await fetch(URL_BASE + "/preview", {
        method: "POST",
        headers: generationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ lang: form.lang, ctx: form }),
      });
      if (!res.ok) {
        const message = await readResponseError(res);
        throw new Error(
          message +
            (res.status === 503 ? " Essayez « Mes colonnes » pour concevoir votre propre registre sans IA." : ""),
        );
      }
      const data = await res.json();
      if (!data.previewId || !data.design?.tables?.length)
        throw new Error("Aperçu indisponible. Veuillez réessayer.");
      setPreview(data);
      setApproved(false);
      try {
        sessionStorage.setItem(key, JSON.stringify({ form, preview: data }));
      } catch {}
    } catch (err) {
      setError(err.message);
    } finally {
      lock.current = false;
      setPhase("idle");
    }
  }
  async function generate() {
    if (!approved || !preview || lock.current || job) return;
    if (Date.now() >= preview.expiresAt) {
      edit({});
      setError("L’aperçu a expiré. Refaites-le sans repayer.");
      return;
    }
    if (required && !order) {
      setAuto(true);
      setOpen((n) => n + 1);
      return;
    }
    setAuto(false);
    lock.current = true;
    setError("");
    setPhase("starting");
    try {
      const body = { previewId: preview.previewId };
      const response = await fetch(URL_BASE + "?async=1", {
        method: "POST",
        headers: generationHeaders({
          "Content-Type": "application/json",
          ...(order ? { "X-Payment-Order": order } : {}),
        }),
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        if (response.status === 410) edit({});
        throw new Error(await readResponseError(response));
      }
      const { jobId } = await response.json();
      if (!jobId) throw new Error("Lancement non confirmé.");
      const title = preview.design.app.name;
      const statusUrl = URL_BASE + "/jobs/" + encodeURIComponent(jobId);
      const record = upsertGeneratedDocument({
        documentType: "excel_app",
        jobId,
        title,
        fileName: title.replace(/[\\/:*?"<>|]/g, "_") + ".xlsx",
        apiBase: BASE,
        statusUrl,
        resultUrl: statusUrl + "/result",
        paymentOrderNumber: order,
        regeneration: {
          url: URL_BASE + "?async=1",
          body,
          method: "POST",
          statusUrlTemplate: URL_BASE + "/jobs/{jobId}",
          resultUrlTemplate: URL_BASE + "/jobs/{jobId}/result",
        },
      });
      clearStoredPayment("excel_app");
      setOrder("");
      setReset((n) => n + 1);
      setJob(record);
      setPhase("queued");
      try {
        sessionStorage.removeItem(key);
      } catch {}
    } catch (err) {
      setError(err.message + " " + warning);
      setPhase("startError");
    } finally {
      lock.current = false;
    }
  }
  useEffect(() => {
    if (auto && order && approved) void generate();
  }, [auto, order, approved]);
  useEffect(() => {
    if (!job) return;
    let stopped = false,
      timer,
      failures = 0;
    const ctrl = new AbortController();
    async function poll() {
      try {
        const res = await fetch(job.statusUrl, {
          headers: generationHeaders(),
          signal: ctrl.signal,
          cache: "no-store",
        });
        if (!res.ok) {
          if (res.status < 500) failures = 3;
          throw new Error(await readResponseError(res));
        }
        const data = await res.json();
        if (stopped) return;
        if (!["queued", "running", "done", "error"].includes(data.status)) throw new Error("État indisponible.");
        failures = 0;
        setPhase(data.status);
        setError(data.error || "");
        if (data.status === "done" || data.status === "error") {
          updateGeneratedDocument(job.jobId, {
            status: data.status,
            error: data.error || null,
            doneAt: new Date().toISOString(),
          });
          return;
        }
      } catch (err) {
        if (stopped) return;
        if (++failures >= 3) {
          setPhase("paused");
          setError(err.message + " " + warning);
          return;
        }
      }
      timer = setTimeout(poll, 2500);
    }
    void poll();
    return () => {
      stopped = true;
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [job, retry]);

  async function download() {
    setPhase("downloading");
    setError("");
    try {
      await downloadGeneratedDocument(job);
    } catch (err) {
      setError(err.message + " " + warning);
    } finally {
      setPhase("done");
    }
  }
  return (
    <main className="mx-auto max-w-4xl pb-8 text-slate-950">
      <header className="relative overflow-hidden rounded-3xl bg-[#0c3034] px-6 py-8 text-white sm:px-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/3 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(#66d6ad 1px,transparent 1px),linear-gradient(90deg,#66d6ad 1px,transparent 1px)",
            backgroundSize: "55px 28px",
            maskImage: "linear-gradient(to right, transparent,black)",
          }}
        />
        <p className="text-xs font-bold uppercase tracking-[.22em] text-emerald-200">Atelier Excel · .xlsx</p>
        <h1 className="relative mt-3 text-3xl font-black tracking-tight sm:text-4xl">
          Votre métier, votre classeur.
        </h1>
        <p className="relative mt-3 max-w-xl leading-6 text-emerald-50">
          Décrivez une journée de travail. Vérifiez les feuilles, les calculs et le graphique proposés avant de
          payer.
        </p>
        <p className="mt-5 text-sm font-semibold text-emerald-200">
          Aperçu gratuit · <ServicePrice type="excel_app" apiBase={BASE} /> par fichier · Sans macros
        </p>
      </header>
      <MobileMoneyPayment
        apiBase={BASE}
        documentType="excel_app"
        variant="dark"
        disabled={busy || !!job}
        className="hidden"
        openSignal={open}
        resetSignal={reset}
        onRequirementChange={setRequired}
        onPaymentReady={setOrder}
      />
      {!job && !preview && (
        <form onSubmit={plan} className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <fieldset disabled={busy} className="min-w-0">
            <label htmlFor="brief" className="text-lg font-bold">
              Que voulez-vous gérer dans Excel ?
            </label>
            <p className="mt-2 text-sm text-slate-600">
              Partez d’un exemple ou écrivez votre demande. Précisez votre métier, les informations à saisir et les
              résultats attendus.
            </p>
            <div className="my-3 flex flex-wrap gap-2">
              {Object.entries(examples).map(([name, prompt]) => (
                <button
                  type="button"
                  key={name}
                  onClick={() => edit({ prompt })}
                  className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  {name}
                </button>
              ))}
            </div>
            <textarea
              id="brief"
              className={fieldStyle + " min-h-40 leading-7"}
              required
              maxLength={3000}
              minLength={20}
              value={form.prompt}
              onChange={(e) => edit({ prompt: e.target.value })}
              placeholder="Je gère un garage. Pour chaque réparation, je veux suivre le véhicule, les pièces, la main-d’œuvre et les acomptes. Calcule le solde et affiche les impayés par statut."
            />
            <div className="mt-1 flex justify-between gap-4 text-xs text-slate-500">
              <span>20 caractères minimum. Ne saisissez pas de données personnelles ou confidentielles.</span>
              <span>{form.prompt.length}/3000</span>
            </div>
            <details className="mt-4 text-sm leading-6 text-slate-600">
              <summary className="cursor-pointer font-semibold text-emerald-800">
                Définir mes colonnes sans IA
              </summary>
              <p>
                Indiquez le titre, puis sur une nouvelle ligne « Colonnes : » et 3 à 15 champs séparés par des
                virgules. Utilisez [A|B] pour les choix et +, -, * ou / entre deux colonnes précédentes. La
                dernière opération alimente la synthèse.
              </p>
              <p className="mt-2 rounded-lg bg-slate-50 p-3 font-mono text-xs leading-5">
                Colonnes : Date, Client, Quantité, Prix, Total = Quantité * Prix
              </p>
            </details>
            <div className="mt-6 grid gap-4 text-sm font-semibold sm:grid-cols-[2fr_1fr_1fr]">
              <label>
                Nom du classeur (facultatif)
                <input
                  className={fieldStyle}
                  maxLength={65}
                  value={form.appName}
                  placeholder="Ex. Gestion Atelier Kivu"
                  onChange={(e) => edit({ appName: e.target.value })}
                />
              </label>
              <label>
                Langue
                <select className={fieldStyle} value={form.lang} onChange={(e) => edit({ lang: e.target.value })}>
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label>
                Devise du fichier
                <select
                  className={fieldStyle}
                  value={form.currency}
                  onChange={(e) => edit({ currency: e.target.value })}
                >
                  {["USD", "CDF", "EUR", "XAF", "XOF", "RWF", "KES", "GBP", "ZAR"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
              <h2 className="font-bold text-emerald-950">Utilisation au quotidien</h2>
              <p className="mt-1 text-slate-700">
                Fiche imprimable, détection des erreurs et guide métier. Le suivi mensuel utilise la première date
                saisie de chaque registre daté.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label>
                  Lignes par registre
                  <select
                    className={fieldStyle}
                    value={form.rows ?? 500}
                    onChange={(e) => edit({ rows: Number(e.target.value) })}
                  >
                    {[250, 500, 1000].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Année de suivi
                  <input
                    className={fieldStyle}
                    type="number"
                    min="1901"
                    max="9998"
                    required
                    value={form.year ?? blank.year}
                    onChange={(e) => edit({ year: e.target.value ? Number(e.target.value) : "" })}
                  />
                </label>
              </div>
              <label className="mt-4 flex gap-2">
                <input
                  type="checkbox"
                  className="accent-emerald-800"
                  checked={form.protect !== false}
                  onChange={(e) => edit({ protect: e.target.checked })}
                />
                Protéger les formules des modifications accidentelles (sans mot de passe)
              </label>
            </div>
            <button
              disabled={form.prompt.trim().length < 20 || busy}
              className={primary + " mt-6 w-full sm:w-auto"}
            >
              {busy ? "Conception du classeur…" : "Créer mon aperçu gratuit"}
            </button>
          </fieldset>
        </form>
      )}
      {!job && preview && (
        <>
          <Design preview={preview} />
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5">
            <label className="flex items-start gap-3 text-sm leading-6">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0 accent-emerald-800"
                checked={approved}
                disabled={busy}
                onChange={(e) => {
                  setApproved(e.target.checked);
                  setAuto(false);
                }}
              />
              Ce plan correspond à mon besoin. Je valide les fonctions présentées.
            </label>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button className={primary} disabled={!approved || busy} onClick={generate}>
                {busy
                  ? "Lancement…"
                  : order || !required
                    ? "Générer mon classeur"
                    : "Payer et générer le classeur"}
              </button>
              <button
                className="text-sm font-semibold underline underline-offset-4"
                disabled={busy}
                onClick={() => edit({})}
              >
                Préciser ma demande
              </button>
            </div>
          </div>
        </>
      )}
      {job && (
        <section aria-live="polite" className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold">{job.title}</h2>
          <p>
            {
              {
                queued: "En file d’attente",
                running: "Création des registres et du tableau de bord…",
                done: "Votre classeur est prêt.",
                paused: "Suivi interrompu",
                downloading: "Téléchargement…",
                error: "Création interrompue",
              }[phase]
            }
          </p>
          {busy && <progress className="w-full accent-emerald-700" aria-label="Traitement en cours" />}
          {phase === "paused" && (
            <button
              className={primary}
              onClick={() => {
                setPhase("queued");
                setRetry((n) => n + 1);
              }}
            >
              Reprendre le suivi
            </button>
          )}
          {phase === "done" && (
            <div className="flex flex-wrap items-center gap-4">
              <button className={primary} onClick={download}>
                Télécharger le classeur Excel
              </button>
              <button
                onClick={() => {
                  setJob(null);
                  edit(blank);
                }}
                className="text-sm font-bold underline"
              >
                Nouveau classeur
              </button>
            </div>
          )}
          <p className="text-sm text-slate-600">
            Retrouvez ce fichier dans{" "}
            <Link className="font-bold underline" to="/documents">
              Mes documents
            </Link>
            .
          </p>
        </section>
      )}
      {error && (
        <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-900">
          {error}
        </div>
      )}
      <ExistingPaymentRecovery
        apiBase={BASE}
        documentType="excel_app"
        visible={phase === "startError" && Boolean(order)}
        currentOrderNumber={order}
        reason={warning}
        prominent
        resetSignal={reset}
        onPaymentReady={setOrder}
      />
    </main>
  );
}
