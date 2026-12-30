import Link from "next/link";
import { Badge, Table, Title } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { day, money, SALE_STATUS } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function Sales() {
  await requireAdmin();
  const [list, { currency }] = await Promise.all([db.sale.findMany({ include: { customer: true, invoices: true }, orderBy: { id: "desc" } }), getSettings()]);
  return (
    <>
      <Title action={{ href: "/ventes/nouveau", label: "Nouvelle vente" }}>Ventes</Title>
      <Table
        head={["Numéro", "Client", "Date", "Total TTC", "État"]}
        empty="Aucune vente."
        rows={list.map((s) => ({
          key: s.id,
          cells: [<Link key="l" href={`/ventes/${s.id}`}>{s.number}</Link>, s.customer.name, day(s.date), money(s.totalTTC, currency), <Badge key="b">{s.status === "DELIVERED" && s.invoices.length ? "Facturée" : SALE_STATUS[s.status]}</Badge>],
        }))}
      />
    </>
  );
}
