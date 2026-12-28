// src/components/Layout.jsx
import React from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { isInstalled } from "../services/docgptDirect.js";
import Navbar from "./Navbar.jsx";

export default function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900" style={isInstalled ? { paddingBottom: "calc(5rem + env(safe-area-inset-bottom, 0px))" } : undefined}>
      <Navbar />
      <main className="mx-auto w-full max-w-6xl px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-5 text-center text-xs text-slate-600">
          Développé par <span className="font-semibold">BISIMWA EMMANUEL</span> •{" "}
          <a className="underline hover:text-slate-900" href="tel:+243816307451">
            +243816307451
          </a>
          {" "}• ETS ROBOTECH •{" "}
          <Link className="underline hover:text-slate-900" to="/privacy">
            Confidentialité
          </Link>
        </div>
      </footer>
      {isInstalled && <nav aria-label="Accès rapides" style={{ paddingBottom: "calc(.5rem + env(safe-area-inset-bottom, 0px))" }} className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white px-2 py-2 shadow-lg">
        {[
          ["/", "Accueil", "M3 10l9-7 9 7v11h-6v-7H9v7H3z"],
          ["/grants", "Offres", "M3 7h18v13H3zM9 7V4h6v3M3 12h18M12 11v3"],
          ["/annuaire", "Annuaire", "M4 3h16v18H4zM2 7h4m-4 5h4m-4 5h4M10 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M9 17a3.5 3.5 0 0 1 7 0"],
          ["/documents", "Documents", "M3 5h7l2 3h9v12H3zM7 12h10m-10 4h7"],
        ].map(([to, label, path]) => <NavLink key={to} to={to} className={({isActive}) => `flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold ${isActive ? "bg-emerald-50 text-emerald-800" : "text-slate-600"}`}>
          <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={path}/></svg>{label}
        </NavLink>)}
      </nav>}
    </div>
  );
}
