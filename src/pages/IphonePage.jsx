import React, { useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import ServicePrice from "../components/payments/ServicePrice.jsx";
import { isInstalled } from "../services/docgptDirect.js";

const steps = [
  {
    title: "Ouvrez cette page dans Safari",
    text: "Si vous venez de WhatsApp ou de Facebook, ouvrez www.droitgpt.com/iphone dans Safari.",
    icon: <><circle cx="12" cy="12" r="10"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/></>,
  },
  {
    title: "Touchez Partager",
    text: "Cherchez le carré avec la flèche vers le haut. Si nécessaire, touchez d’abord le menu « … ».",
    icon: <path d="M8 9H4v12h16V9h-4M12 15V2m-5 5 5-5 5 5"/>,
  },
  {
    title: "Choisissez « Sur l’écran d’accueil »",
    text: "Activez « Ouvrir comme app web » si proposé, puis touchez « Ajouter ». Ouvrez DOCGPT et connectez-vous avec votre compte DroitGPT.",
    icon: <><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/></>,
  },
];

export default function IphonePage() {
  useEffect(() => {
    const previous = document.title;
    document.title = "DOCGPT";
    window.scrollTo(0, 0);
    return () => { document.title = previous; };
  }, []);
  if (isInstalled) return <Navigate to="/" replace />;
  return (
    <article className="mx-auto max-w-5xl text-slate-950">
      <header className="grid items-center gap-8 overflow-hidden rounded-[2rem] bg-[radial-gradient(circle_at_90%_12%,#156456,transparent_54%),linear-gradient(120deg,#061c1a,#0f172a)] p-6 text-white sm:p-10 md:grid-cols-[1fr_14rem] lg:p-12">
        <div>
          <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-emerald-200">
            <img src="/docgpt-512.png" alt="" width="48" height="48" className="rounded-xl"/>
            DOCGPT · App web
          </div>
          <h1 className="mt-5 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Vos dossiers <span className="text-emerald-200">sur iPhone.</span>
          </h1>
          <p className="mt-4 max-w-lg leading-7 text-slate-200">Retrouvez vos business plans, mémoires et projets ONG depuis votre écran d’accueil, sans passer par l’App Store.</p>
          <p className="mt-5 text-sm font-semibold text-emerald-200">Installation gratuite · Connexion Internet requise</p>
        </div>
        <figure className="hidden rounded-3xl border border-white/20 bg-white/10 p-4 md:block">
          <img className="rounded-2xl bg-white" width="190" height="190" src="/docgpt-iphone-qr.svg" alt="QR code vers www.droitgpt.com/iphone"/>
          <figcaption className="mt-3 text-center text-sm font-medium text-emerald-50">Scannez avec votre iPhone</figcaption>
        </figure>
      </header>
      <section className="my-8">
        <h2 className="text-2xl font-black tracking-tight">Installer DOCGPT avec Safari</h2>
        <ol className="mt-5 grid gap-5 md:grid-cols-3">
          {steps.map(({ title, text, icon }, i) => (
            <li key={title} className="border-t-2 border-emerald-700 pt-4">
              <div className="flex items-center justify-between text-emerald-800">
                <span className="font-mono text-sm">0{i + 1}</span>
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
              </div>
              <h3 className="mt-2 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm leading-6 text-emerald-950">
        <h2 className="font-black">Mobile Money et Visa</h2>
        <p className="my-1">Business plan : <ServicePrice type="businessplan" /> · Mémoire : <ServicePrice type="memoire" /> · Projet ONG : <ServicePrice type="ngo_project" /> par génération, hors frais éventuels de l’opérateur.</p>
        <p>Après validation, revenez dans DOCGPT pour vérifier le paiement. En cas de débit, ne payez pas une deuxième fois.</p>
      </section>
      <Link className="mt-6 inline-flex font-semibold text-emerald-800 underline underline-offset-4" to="/">Continuer sur le site</Link>
    </article>
  );
}
