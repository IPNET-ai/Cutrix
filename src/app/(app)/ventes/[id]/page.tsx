import Link from "next/link";
import { notFound } from "next/navigation";
import { saleStep } from "@/app/actions";
import { ActionForm } from "@/components/forms";
import { Badge, Table, Title, Totals } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { day, money, qty, SALE_STATUS } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const sale = await db.sale.findUnique({
    where: { id: Number((await params).id) || 0 },
    include: { customer: true, invoices: { orderBy: { id: "asc" } }, lines: { include: { product: true }, orderBy: { id: "asc" } } },
  });
  if (!sale) notFound();
  const { currency } = await getSettings();
  const step = (name: string, label: string, variant = "btn", confirm?: string) => (
    <ActionForm action={saleStep} submit={label} variant={variant} confirm={confirm}>
      <input type="hidden" name="id" value={sale.id} /><input type="hidden" name="step" value={name} />
    </ActionForm>
  );
  return (
    <>
      <Title>Vente {sale.number}</Title>
      <p className="mb-4 text-sm">{sale.customer.name} · {day(sale.date)} · <Badge>{SALE_STATUS[sale.status]}</Badge></p>
      <Table
        head={["Produit", "Quantité", "Prix HT", "TVA", "Total HT"]}
        empty=""
        rows={sale.lines.map((l) => ({ key: l.id, cells: [l.product.name, qty(l.quantity), money(l.unitPrice), `${qty(l.vatRate)} %`, money(l.totalHT)] }))}
      />
      <Totals ht={sale.totalHT} vat={sale.totalVAT} ttc={sale.totalTTC} currency={currency} />
      {sale.notes && <p className="mt-3 text-sm text-slate-600">{sale.notes}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        {sale.status === "DRAFT" && step("deliver", "Valider la livraison")}
        {sale.status === "DELIVERED" && !sale.invoices.length && step("invoice", "Émettre la facture")}
        {sale.status !== "CANCELLED" && !sale.invoices.length && step("cancel", "Annuler la vente", "btn-danger", "Annuler cette vente ?")}
        {sale.invoices.map((i) => <Link key={i.id} className="btn-ghost" href={`/factures/${i.id}`}>{i.number}</Link>)}
      </div>
    </>
  );
}
