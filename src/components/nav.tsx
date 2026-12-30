"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  ["/", "Tableau de bord"],
  ["/produits", "Produits"],
  ["/clients", "Clients"],
  ["/fournisseurs", "Fournisseurs"],
  ["/achats", "Achats"],
  ["/ventes", "Ventes"],
  ["/stock", "Stock"],
  ["/factures", "Factures"],
  ["/parametres", "Paramètres"],
];

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn-ghost md:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
        Menu
      </button>
      <nav className={`${open ? "flex" : "hidden"} w-full flex-col gap-1 md:flex`}>
        {LINKS.map(([href, label]) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link key={href} href={href} onClick={() => setOpen(false)} className={`rounded-md px-3 py-2 text-sm font-medium ${active ? "bg-indigo-50 text-indigo-800" : "text-slate-600 hover:bg-slate-100"}`}>
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
