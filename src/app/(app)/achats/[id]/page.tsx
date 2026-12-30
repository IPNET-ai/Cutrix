import { notFound } from "next/navigation";
import { purchaseStep } from "@/app/actions";
import { ActionForm } from "@/components/forms";
import { Badge, Payments, Table, Title, Totals } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { day, money, PURCHASE_STATUS, qty } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const purchase = await db.purchase.findUnique({
    where: { id: Number((await params).id) || 0 },
    include: { supplier: true, lines: { include: { product: true }, orderBy: { id: "asc" } }, payments: { orderBy: { id: "asc" } } },
  });
  if (!purchase) notFound();
  const { currency } = await getSettings();
  return (
    <>
      <Title>Achat {purchase.number}</Title>
      <p className="mb-4 text-sm">{purchase.supplier.name} · {day(purchase.date)} · <Badge>{PURCHASE_STATUS[purchase.status]}</Badge></p>
      <Table
        head={["Produit", "Quantité", "Prix HT", "TVA", "Total HT"]}
        empty=""
        rows={purchase.lines.map((l) => ({ key: l.id, cells: [l.product.name, qty(l.quantity), money(l.unitPrice), `${qty(l.vatRate)} %`, money(l.totalHT)] }))}
      />
      <Totals ht={purchase.totalHT} vat={purchase.totalVAT} ttc={purchase.totalTTC} currency={currency} />
      {purchase.notes && <p className="mt-3 text-sm text-slate-600">{purchase.notes}</p>}
      {purchase.status === "DRAFT" && (
        <div className="mt-4 flex flex-wrap gap-3">
          <ActionForm action={purchaseStep} submit="Réceptionner la marchandise">
            <input type="hidden" name="id" value={purchase.id} /><input type="hidden" name="step" value="receive" />
          </ActionForm>
          <ActionForm action={purchaseStep} submit="Annuler l’achat" variant="btn-danger" confirm="Annuler cet achat ?">
            <input type="hidden" name="id" value={purchase.id} /><input type="hidden" name="step" value="cancel" />
          </ActionForm>
        </div>
      )}
      {purchase.status === "RECEIVED" && (
        <Payments target="purchase" id={purchase.id} remaining={purchase.totalTTC.sub(purchase.paidAmount)} currency={currency} payments={purchase.payments} open />
      )}
    </>
  );
}
