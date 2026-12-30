import Link from "next/link";
import { Table, Title } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { day, INVOICE_STATUS, money, qty } from "@/lib/format";
import { D } from "@/lib/money";
import { getSettings } from "@/lib/settings";

export default async function Dashboard() {
  await requireAdmin();
  const now = new Date();
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [{ currency }, sales, purchases, open, received, products, recent] = await Promise.all([
    getSettings(),
    // Invoices and credit notes (negative) net out.
    db.invoice.aggregate({ where: { date: { gte: month } }, _sum: { totalHT: true } }),
    db.purchase.aggregate({ where: { status: "RECEIVED", date: { gte: month } }, _sum: { totalHT: true } }),
    db.invoice.aggregate({ where: { type: "INVOICE", status: "ISSUED" }, _sum: { totalTTC: true, paidAmount: true } }),
    db.purchase.aggregate({ where: { status: "RECEIVED" }, _sum: { totalTTC: true, paidAmount: true } }),
    db.product.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.invoice.findMany({ orderBy: { id: "desc" }, take: 5, include: { customer: true } }),
  ]);
  const stockValue = products.reduce((s, p) => s.add(p.stockQty.mul(p.avgCost)), D(0));
  const low = products.filter((p) => p.minStock.gt(0) && p.stockQty.lte(p.minStock));
  const cards = [
    ["Ventes du mois (HT)", money(sales._sum.totalHT ?? 0, currency), "/factures"],
    ["Achats du mois (HT)", money(purchases._sum.totalHT ?? 0, currency), "/achats"],
    ["À encaisser", money(D(open._sum.totalTTC ?? 0).sub(open._sum.paidAmount ?? 0), currency), "/factures"],
    ["À payer", money(D(received._sum.totalTTC ?? 0).sub(received._sum.paidAmount ?? 0), currency), "/achats"],
    ["Valeur du stock", money(stockValue, currency), "/stock"],
    ["Produits sous le seuil", String(low.length), "/stock"],
  ];
  return (
    <>
      <Title>Tableau de bord</Title>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {cards.map(([label, value, href]) => (
          <Link key={label} href={href} className="card hover:border-indigo-300">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-lg font-semibold sm:text-2xl">{value}</p>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid gap-6 2xl:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-2 font-semibold">Dernières factures</h2>
          <Table
            head={["Numéro", "Client", "Date", "TTC", "État"]}
            empty="Aucune facture pour le moment."
            rows={recent.map((i) => ({
              key: i.id,
              cells: [<Link key="l" href={`/factures/${i.id}`}>{i.number}</Link>, i.customer.name, day(i.date), money(i.totalTTC, currency), INVOICE_STATUS[i.status]],
            }))}
          />
        </section>
        <section className="min-w-0">
          <h2 className="mb-2 font-semibold">Stock à réapprovisionner</h2>
          <Table
            head={["Produit", "Stock", "Seuil"]}
            empty="Aucune alerte de stock."
            rows={low.map((p) => ({ key: p.id, cells: [<Link key="l" href={`/produits/${p.id}`}>{p.name}</Link>, qty(p.stockQty), qty(p.minStock)] }))}
          />
        </section>
      </div>
    </>
  );
}
