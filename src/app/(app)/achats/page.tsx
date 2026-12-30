import Link from "next/link";
import { Badge, Table, Title } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { day, money, PURCHASE_STATUS } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function Purchases() {
  await requireAdmin();
  const [list, { currency }] = await Promise.all([db.purchase.findMany({ include: { supplier: true }, orderBy: { id: "desc" } }), getSettings()]);
  return (
    <>
      <Title action={{ href: "/achats/nouveau", label: "Nouvel achat" }}>Achats</Title>
      <Table
        head={["Numéro", "Fournisseur", "Date", "Total TTC", "Payé", "État"]}
        empty="Aucun achat."
        rows={list.map((p) => ({
          key: p.id,
          cells: [<Link key="l" href={`/achats/${p.id}`}>{p.number}</Link>, p.supplier.name, day(p.date), money(p.totalTTC, currency), money(p.paidAmount, currency), <Badge key="b">{PURCHASE_STATUS[p.status]}</Badge>],
        }))}
      />
    </>
  );
}
