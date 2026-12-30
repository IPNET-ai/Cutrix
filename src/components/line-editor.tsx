"use client";

import { useState } from "react";

export type ProductOption = { id: number; label: string; price: string; vatRate: string };
type Line = { key: number; productId: string; quantity: string; unitPrice: string; vatRate: string };

const n = (v: string) => Number(v.replace(",", ".")) || 0;
const fmt = (v: number) => v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function LineEditor({ products, currency }: { products: ProductOption[]; currency: string }) {
  const blank = (key: number): Line => ({ key, productId: "", quantity: "1", unitPrice: "", vatRate: "" });
  const [lines, setLines] = useState<Line[]>([blank(0)]);
  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  // Indicative only: the server recomputes every amount.
  const ht = lines.reduce((s, l) => s + n(l.quantity) * n(l.unitPrice), 0);
  const vat = lines.reduce((s, l) => s + (n(l.quantity) * n(l.unitPrice) * n(l.vatRate)) / 100, 0);

  return (
    <div className="col-span-full space-y-3">
      <input type="hidden" name="lines" value={JSON.stringify(lines.map(({ key: _, ...l }) => l))} />
      {lines.map((l, i) => (
        <div key={l.key} className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 p-3 md:grid-cols-[1fr_7rem_9rem_6rem_auto] md:items-end">
          <label className="field col-span-3 md:col-span-1">
            Produit
            <select
              aria-label={`Produit ligne ${i + 1}`}
              value={l.productId}
              onChange={(e) => {
                const p = products.find((x) => String(x.id) === e.target.value);
                set(l.key, { productId: e.target.value, unitPrice: p?.price ?? "", vatRate: p?.vatRate ?? "" });
              }}
            >
              <option value="">— Choisir —</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Quantité
            <input aria-label={`Quantité ligne ${i + 1}`} inputMode="decimal" value={l.quantity} onChange={(e) => set(l.key, { quantity: e.target.value })} />
          </label>
          <label className="field">
            Prix HT
            <input aria-label={`Prix ligne ${i + 1}`} inputMode="decimal" value={l.unitPrice} onChange={(e) => set(l.key, { unitPrice: e.target.value })} />
          </label>
          <label className="field">
            TVA %
            <input aria-label={`TVA ligne ${i + 1}`} inputMode="decimal" value={l.vatRate} onChange={(e) => set(l.key, { vatRate: e.target.value })} />
          </label>
          <button type="button" className="btn-ghost col-span-3 md:col-span-1" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
            Retirer
          </button>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn-ghost" onClick={() => setLines((ls) => [...ls, blank(Math.max(...ls.map((l) => l.key)) + 1)])}>
          + Ajouter une ligne
        </button>
        <p className="text-sm">
          HT {fmt(ht)} · TVA {fmt(vat)} · <strong>TTC {fmt(ht + vat)} {currency}</strong>
        </p>
      </div>
    </div>
  );
}
