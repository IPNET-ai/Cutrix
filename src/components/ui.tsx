import Link from "next/link";
import { money, PAYMENT_METHODS, day } from "@/lib/format";
import { addPayment } from "@/app/actions";
import { ActionForm } from "./forms";

export function Title({ children, action }: { children: React.ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">{children}</h1>
      {action && <Link className="btn" href={action.href}>{action.label}</Link>}
    </div>
  );
}

export function Table({ head, rows, empty }: { head: string[]; rows: { key: React.Key; cells: React.ReactNode[] }[]; empty: string }) {
  if (!rows.length) return <p className="card text-sm text-slate-500">{empty}</p>;
  return (
    <div className="card overflow-x-auto !p-0">
      <table className="w-full text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
          <tr>{head.map((h) => <th key={h} className="whitespace-nowrap px-4 py-2.5 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.key}>{r.cells.map((c, i) => <td key={i} className="whitespace-nowrap px-4 py-2.5">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Badge({ children }: { children: React.ReactNode }) {
  return <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{children}</span>;
}

export function Totals({ ht, vat, ttc, currency }: { ht: { toString(): string }; vat: { toString(): string }; ttc: { toString(): string }; currency: string }) {
  return (
    <dl className="ml-auto mt-3 grid w-full max-w-xs grid-cols-2 gap-1 text-sm">
      <dt>Total HT</dt><dd className="text-right">{money(ht, currency)}</dd>
      <dt>TVA</dt><dd className="text-right">{money(vat, currency)}</dd>
      <dt className="font-semibold">Total TTC</dt><dd className="text-right font-semibold">{money(ttc, currency)}</dd>
    </dl>
  );
}

export function Payments({
  target,
  id,
  remaining,
  currency,
  payments,
  open,
}: {
  target: "invoice" | "purchase";
  id: number;
  remaining: { toString(): string };
  currency: string;
  payments: { id: number; date: Date; amount: { toString(): string }; method: keyof typeof PAYMENT_METHODS; reference: string }[];
  open: boolean;
}) {
  return (
    <section className="mt-6 space-y-3">
      <h2 className="font-semibold">Règlements — reste {money(remaining, currency)}</h2>
      <Table
        head={["Date", "Mode", "Référence", "Montant"]}
        empty="Aucun règlement."
        rows={payments.map((p) => ({ key: p.id, cells: [day(p.date), PAYMENT_METHODS[p.method], p.reference, money(p.amount, currency)] }))}
      />
      {open && Number(remaining) > 0 && (
        <ActionForm key={remaining.toString()} action={addPayment} submit="Enregistrer le règlement" className="card grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="target" value={target} />
          <input type="hidden" name="id" value={id} />
          <label className="field">Montant<input name="amount" inputMode="decimal" defaultValue={Number(remaining).toFixed(2)} required /></label>
          <label className="field">
            Mode
            <select name="method">{Object.entries(PAYMENT_METHODS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <label className="field">Référence<input name="reference" /></label>
        </ActionForm>
      )}
    </section>
  );
}
