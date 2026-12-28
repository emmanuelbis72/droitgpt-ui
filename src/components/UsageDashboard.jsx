import React, { useEffect, useState } from "react";

const api = (import.meta.env.VITE_BP_API_BASE || "https://businessplan-v9yy.onrender.com").replace(/\/$/, "");
const labels = {
  businessplan: "Business plan",
  memoire: "Mémoire",
  ngo_project: "Projet ONG",
  excel_app: "Excel",
  grants_management: "Subventions",
};
const states = { running: "En cours", done: "Terminé", error: "Échec", preview: "Aperçu" };
const fmt = (n, p = 0) => (n == null ? "N/D" : n.toLocaleString("fr-FR", { maximumFractionDigits: p }));
const usd = (n) => (n == null ? "N/D" : fmt(n, 6) + " $");
const input = "rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white";
const sum = (rows, key) => rows.reduce((n, r) => n + (r[key] ?? 0), 0);

export default function UsageDashboard({ token }) {
  const [days, setDays] = useState("30"),
    [service, setService] = useState(""),
    [reload, setReload] = useState(0);
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [page, setPage] = useState(0),
    [search, setSearch] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    setPage(0);
    fetch(api + "/admin/ai-usage?" + new URLSearchParams({ days, service }), {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok)
          throw Error(
            r.status === 403
              ? "Accès administrateur requis."
              : "Suivi indisponible. Vérifiez la connexion et le stockage des mesures.",
          );
        return r.json();
      })
      .then((v) => {
        if (!controller.signal.aborted) setData(v);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [token, days, service, reload]);
  const rows = data?.rows ?? [],
    net = rows.filter((r) => r.margin != null),
    missing = rows.length - net.length;
  const docs = rows.filter((r) => !r.preview),
    amount = sum(rows, "revenue"),
    cost = sum(rows, "cost");
  const groups = Object.entries(labels)
    .map(([key, name]) => ({ name, items: rows.filter((r) => r.service === key) }))
    .filter((g) => g.items.length);
  const results = rows.filter((r) => r.jobId.includes(search.trim().toLowerCase()));
  const tiles = [
    ["Paiements liés", usd(amount), docs.filter((r) => r.revenue > 0).length + " paiements confirmés"],
    ["Coût IA estimé", usd(cost), fmt(sum(rows, "input") + sum(rows, "output")) + " jetons mesurés"],
    [
      "Marge après IA",
      net.length ? usd(sum(net, "margin")) : "N/D",
      missing ? missing + " lignes exclues (incomplètes)" : "Avant frais et hébergement",
    ],
    [
      "Documents terminés",
      fmt(docs.filter((r) => r.status === "done").length),
      docs.filter((r) => r.status === "error").length +
        " échecs · " +
        (rows.length - docs.length) +
        " aperçus séparés",
    ],
  ];
  return (
    <section className="border-b border-slate-700 bg-[#0c1927] p-4 sm:p-6" aria-label="Coûts de génération">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Coûts et marges par document</h2>
        <div className="flex flex-wrap gap-2">
          <select className={input} aria-label="Période" value={days} onChange={(e) => setDays(e.target.value)}>
            {[1, 7, 30, 90].map((d) => (
              <option key={d} value={d}>
                {d === 1 ? "24 heures" : d + " jours"}
              </option>
            ))}
          </select>
          <select
            className={input}
            aria-label="Service"
            value={service}
            onChange={(e) => setService(e.target.value)}
          >
            <option value="">Tous les services</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button type="button" className={input} onClick={() => setReload((x) => x + 1)}>
            Actualiser
          </button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-amber-200">
          {error}
        </p>
      ) : !data ? (
        <p className="mt-4" role="status">
          Lecture des mesures…
        </p>
      ) : !rows.length ? (
        <p className="mt-4 text-sm text-slate-300">
          Aucune génération mesurée pour ce filtre. Le suivi commence à la mise en service. Les anciens coûts ne
          sont pas reconstitués.
        </p>
      ) : (
        <>
          {data.limited && (
            <p className="mt-3 text-amber-200">
              Toutes les statistiques portent sur les 5 000 dernières lignes. Réduisez la période.
            </p>
          )}
          <div className="my-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {tiles.map(([a, b, c]) => (
              <div key={a} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-xs text-slate-300">{a}</div>
                <strong className="my-2 block text-xl tabular-nums text-emerald-200">{b}</strong>
                <span className="text-xs text-slate-300">{c}</span>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            {groups
              .sort((a, b) => sum(b.items, "cost") - sum(a.items, "cost"))
              .map(({ name, items }) => {
                const total = sum(items, "cost"),
                  complete = items.filter((r) => r.status === "done" && !r.partial);
                return (
                  <div key={name} className="text-sm">
                    <div className="mb-1 flex flex-wrap justify-between gap-x-3">
                      <strong>{name}</strong>
                      <span className="text-slate-300">
                        {usd(total)} au total ·{" "}
                        {complete.length ? usd(sum(complete, "cost") / complete.length) : "N/D"} / document terminé
                        · {fmt(sum(items, "calls"))} appels
                      </span>
                    </div>
                    <div className="h-1.5 rounded bg-slate-700">
                      <div
                        className="h-full rounded bg-teal-300"
                        style={{ width: (cost ? (total / cost) * 100 : 0) + "%" }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-300">
            Les coûts incluent les échecs et aperçus IA. Une marge est calculée seulement pour les lignes
            complètes, sur le paiement confirmé en USD moins DeepSeek, hors commissions, remboursements, taxes et
            autres charges. Un aperçu lié à un achat est compté une seule fois. Coûts estimés selon le modèle, le
            cache et les horaires UTC, hors exceptions de jours fériés.
          </p>
          <div className="my-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">Détail des générations</h3>
            <input
              placeholder="Filtrer par identifiant"
              aria-label="Filtrer par identifiant"
              className={input + " w-full sm:w-60"}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-right text-xs tabular-nums">
              <thead className="text-slate-300">
                <tr>
                  {["Service et date", "État", "Appels", "Entrée / sortie", "Payé", "Coût IA", "Marge"].map(
                    (h) => (
                      <th key={h} className="px-2 py-3 first:text-left">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {results.slice(page * 12, page * 12 + 12).map((r) => (
                  <tr key={r.jobId} className="border-t border-slate-700 align-top">
                    <td className="p-2 text-left">
                      <details>
                        <summary className="cursor-pointer font-bold">
                          {labels[r.service]}{" "}
                          {r.preview
                            ? "· aperçu"
                            : r.mode === "lite"
                              ? "· Lite"
                              : r.mode === "revision"
                                ? "· révision"
                                : ""}
                        </summary>
                        <div className="mt-2 max-w-52 space-y-1 break-words text-slate-300">
                          <p>{r.jobId}</p>
                          <p>{r.models.join(", ") || "Aucun modèle mesuré"}</p>
                          <p>
                            Cache : {fmt(r.cached)} · Raisonnement : {fmt(r.reasoning)}
                          </p>
                          <p>
                            Appels échoués : {r.errors} · Limites de longueur : {r.truncated}
                          </p>
                        </div>
                      </details>
                      <div className="mt-1 text-slate-400">{new Date(r.startedAt).toLocaleString("fr-FR")}</div>
                    </td>
                    <td className="p-2">
                      {states[r.status]}
                      {r.partial && <p className="text-amber-200">Partiel</p>}
                      {r.truncated > 0 && <p className="text-amber-200">{r.truncated} à la limite</p>}
                      {r.empty > 0 && <p className="text-rose-300">Réponses vides : {r.empty}</p>}
                    </td>
                    <td className="p-2">{r.calls}</td>
                    <td className="p-2">
                      {fmt(r.input)} / {fmt(r.output)}
                    </td>
                    <td className="p-2">{usd(r.revenue)}</td>
                    <td className="p-2">{r.partial && !r.cost ? "N/D" : usd(r.cost)}</td>
                    <td className={r.margin < 0 ? "p-2 text-rose-300" : "p-2 text-emerald-200"}>
                      {usd(r.margin)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs">
            <button className={input + " disabled:opacity-40"} disabled={!page} onClick={() => setPage(page - 1)}>
              Précédent
            </button>
            {results.length
              ? page * 12 + 1 + " à " + Math.min(page * 12 + 12, results.length) + " sur " + results.length
              : "Aucun résultat"}
            <button
              className={input + " disabled:opacity-40"}
              disabled={(page + 1) * 12 >= results.length}
              onClick={() => setPage(page + 1)}
            >
              Suivant
            </button>
          </div>
        </>
      )}
      <details className="mt-5 rounded-xl border border-slate-600 p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Repères de test · 3 générations hors ventes</summary>
        <p className="mt-3 text-xs text-slate-300">
          Essais locaux du 28/12/2026, version 7216cc9, avec DeepSeek Flash en heures creuses. Dossiers en
          français, hors mode Lite. Un essai par service, pas une moyenne ni une estimation de facture. Le mémoire
          utilise un plan fourni. Le projet ONG comportait une section vide.
        </p>
        {[
          ["Business plan", 21, 14136, 38289, 0.024040251],
          ["Mémoire", 24, 21176, 50165, 0.0323346],
          ["Projet ONG", 29, 18247, 110590, 0.067661034],
        ].map(([label, calls, input, output, cost]) => (
          <div
            key={label}
            className="mt-3 flex flex-wrap justify-between gap-2 border-t border-slate-700 pt-2 text-xs"
          >
            <b>{label}</b>
            <span>
              {calls} appels · {fmt(input)} en entrée · {fmt(output)} en sortie
            </span>
            <b>{usd(cost)}</b>
          </div>
        ))}
      </details>
    </section>
  );
}
