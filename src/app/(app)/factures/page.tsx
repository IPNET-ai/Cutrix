import Link from "next/link";
import { Badge, Table, Title } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { day, INVOICE_STATUS, money } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function Invoices() {
  await requireAdmin();
  const [list, { currency }] = await Promise.all([db.invoice.findMany({ include: { customer: true }, orderBy: { id: "desc" } }), getSettings()]);
  return (
    <>
      <Title>Factures</Title>
      <Table
        head={["Numéro", "Client", "Date", "Échéance", "Total TTC", "État"]}
        empty="Aucune facture. Les factures s’émettent depuis une vente livrée."
        rows={list.map((i) => ({
          key: i.id,
          cells: [<Link key="l" href={`/factures/${i.id}`}>{i.number}</Link>, i.customer.name, day(i.date), day(i.dueDate), money(i.totalTTC, currency), <Badge key="b">{i.type === "CREDIT_NOTE" ? "Avoir" : INVOICE_STATUS[i.status]}</Badge>],
        }))}
      />
    </>
  );
}
