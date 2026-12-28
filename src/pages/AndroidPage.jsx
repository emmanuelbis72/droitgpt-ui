import ServicePrice from "../components/payments/ServicePrice.jsx";
import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { isDirect } from "../services/docgptDirect.js";
import release from "../android-release.json";

const steps = [
  ["Téléchargez", "Sur votre téléphone Android, touchez « Télécharger l’APK ». Depuis un ordinateur, scannez le code avec le téléphone."],
  ["Installez", "Ouvrez le fichier dans Téléchargements. Si Android le demande, autorisez uniquement ce navigateur à installer l’application, puis retirez cette autorisation. Ne contournez pas une alerte de sécurité."],
  ["Connectez-vous", "Ouvrez DOCGPT avec vos identifiants DroitGPT. Vos dossiers restent accessibles dans Mes documents."],
];

export default function AndroidPage() {
  useEffect(() => {
    const previous = document.title;
    document.title = "DOCGPT Direct pour Android | DroitGPT";
    return () => { document.title = previous; };
  }, []);
  return (
    <article className="mx-auto max-w-5xl text-slate-950">
      <div className="grid overflow-hidden rounded-[2rem] bg-[radial-gradient(circle_at_88%_20%,#145948,transparent_50%),linear-gradient(120deg,#061c1a,#0f172a)] p-6 text-white sm:p-10 md:grid-cols-[1fr_15rem] md:items-center md:gap-10 lg:p-14">
        <div>
          <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-emerald-200">
            <svg aria-hidden="true" viewBox="0 0 36 36" className="h-10 w-10">
              <rect width="36" height="36" fill="#6ee7b7" rx="10"/>
              <path fill="#06221e" fillRule="evenodd" d="M7 8h7a10 10 0 0 1 0 20H7zm5 5v10h2a5 5 0 1 0 0-10zM25 11h6v3h-6zm1 6h5v3h-5zm-1 6h6v3h-6z"/>
            </svg>
            DOCGPT Direct
          </div>
          <h1 className="mt-7 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Vos dossiers, <br/><span className="text-emerald-200">sur Android.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-200">
            Importez un brouillon, préparez votre business plan, mémoire ou projet ONG et retrouvez vos fichiers Word et PDF sur votre téléphone.
          </p>
          {isDirect ? <Link to="/documents" className="mt-7 inline-flex rounded-full bg-emerald-300 px-6 py-4 font-bold text-emerald-950">Accéder à mes documents</Link> :
            <a href={"/downloads/" + release.file} download={release.file}
              className="mt-7 inline-flex w-full items-center justify-center gap-3 rounded-full bg-emerald-300 px-6 py-4 font-black text-emerald-950 transition-colors hover:bg-emerald-200 sm:w-auto">
              <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
              Télécharger l’APK
            </a>}
          <p className="mt-4 text-xs leading-5 text-emerald-100">Android 6 ou supérieur · v{release.version} · {Math.ceil(release.bytes / 1024)} Ko</p>
          <p className="mt-1 text-sm text-slate-300">Installation gratuite. Connexion Internet requise.</p>
        </div>
        <figure className="hidden rounded-[1.7rem] border border-white/20 bg-white/10 p-5 md:block">
          <img src="/docgpt-android-qr.svg" width="200" height="200" className="rounded-2xl bg-white" alt="QR code vers www.droitgpt.com/android"/>
          <figcaption className="mt-4 text-center text-sm font-medium leading-5 text-emerald-50">Scannez avec votre téléphone Android</figcaption>
        </figure>
      </div>
      <section className="mt-8">
        <h2 className="text-2xl font-black tracking-tight">Installer depuis le site officiel</h2>
        <ol className="mt-5 grid gap-5 md:grid-cols-3">
          {steps.map(([title, text], i) => <li key={title} className="border-t-2 border-emerald-700 pt-4">
            <h3 className="flex items-center gap-3 text-lg font-bold"><span className="font-mono text-sm text-emerald-700">0{i + 1}</span>{title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
          </li>)}
        </ol>
      </section>
      <section className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm leading-6 text-emerald-950">
        <h2 className="font-black">Payer par Mobile Money ou Visa</h2>
        <p className="mt-1">Par génération : business plan <ServicePrice type="businessplan" />, mémoire <ServicePrice type="memoire" />, projet ONG <ServicePrice type="ngo_project" />, hors frais éventuels de l’opérateur. Pour Mobile Money, saisissez les 9 chiffres après 243 et validez sur votre téléphone. Revenez dans DOCGPT pour vérifier le statut avant tout nouveau paiement.</p>
      </section>
      <details className="my-6 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <summary className="cursor-pointer font-bold">Vérifier le fichier et sa provenance</summary>
        <p className="my-3 break-all">{release.file} · com.droitgpt.docgpt.direct</p>
        <p className="mb-1">Empreinte SHA-256 du fichier</p>
        <code className="break-all text-xs text-slate-600">{release.sha256}</code>
      </details>
    </article>
  );
}
