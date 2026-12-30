import Link from "next/link";
import { notFound } from "next/navigation";
import { creditAction } from "@/app/actions";
import { ActionForm } from "@/components/forms";
import { Badge, Payments, Table, Title, Totals } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { day, INVOICE_STATUS, money, qty } from "@/lib/format";
import type { InvoiceLine } from "@/lib/services/invoices";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const invoice = await db.invoice.findUnique({
    where: { id: Number((await params).id) || 0 },
    include: { sale: true, original: true, creditNote: true, payments: { orderBy: { id: "asc" } } },
  });
  if (!invoice) notFound();
  const { currency } = invoice.seller as { currency: string };
  const buyer = invoice.buyer as { name: string };
  const credit = invoice.type === "CREDIT_NOTE";
  const linked = invoice.original ?? invoice.creditNote;
  return (
    <>
      <Title>{credit ? "Avoir" : "Facture"} {invoice.number}</Title>
      <p className="mb-4 text-sm">
        {buyer.name} · {day(invoice.date)}{!credit && ` · échéance ${day(invoice.dueDate)}`} · <Badge>{credit ? "Avoir" : INVOICE_STATUS[invoice.status]}</Badge>
        {" · "}<Link className="link" href={`/ventes/${invoice.saleId}`}>{invoice.sale.number}</Link>
        {linked && <>{" · "}<Link className="link" href={`/factures/${linked.id}`}>{linked.number}</Link></>}
      </p>
      <Table
        head={["Désignation", "Quantité", "Prix HT", "TVA", "Total HT"]}
        empty=""
        rows={(invoice.lines as InvoiceLine[]).map((l, i) => ({ key: i, cells: [l.name, qty(l.quantity), money(l.unitPrice), `${qty(l.vatRate)} %`, money(l.totalHT)] }))}
      />
      <Totals ht={invoice.totalHT} vat={invoice.totalVAT} ttc={invoice.totalTTC} currency={currency} />
      <div className="mt-4 flex flex-wrap gap-3">
        <a className="btn" href={`/factures-pdf/${invoice.id}`} target="_blank">Ouvrir le PDF</a>
        {!credit && invoice.status === "ISSUED" && invoice.paidAmount.isZero() && (
          <ActionForm action={creditAction} submit="Annuler par un avoir" variant="btn-danger" confirm="Créer un avoir et remettre la marchandise en stock ?">
            <input type="hidden" name="id" value={invoice.id} />
          </ActionForm>
        )}
      </div>
      {!credit && invoice.status !== "CANCELLED" && (
        <Payments target="invoice" id={invoice.id} remaining={invoice.totalTTC.sub(invoice.paidAmount)} currency={currency} payments={invoice.payments} open={invoice.status === "ISSUED"} />
      )}
    </>
  );
}
