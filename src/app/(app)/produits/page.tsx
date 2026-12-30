import Link from "next/link";
import { Badge, Table, Title } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, qty } from "@/lib/format";

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const { q = "" } = await searchParams;
  const products = await db.product.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { name: "asc" },
  });
  return (
    <>
      <Title action={{ href: "/produits/nouveau", label: "Nouveau produit" }}>Produits</Title>
      <form className="mb-3 flex max-w-md gap-2">
        <input name="q" defaultValue={q} placeholder="Rechercher" aria-label="Rechercher" />
        <button className="btn-ghost">Rechercher</button>
      </form>
      <Table
        head={["Référence", "Désignation", "Prix d’achat", "Prix de vente", "Stock", ""]}
        empty="Aucun produit."
        rows={products.map((p) => ({
          key: p.id,
          cells: [p.sku, <Link key="l" href={`/produits/${p.id}`}>{p.name}</Link>, money(p.purchasePrice), money(p.salePrice), `${qty(p.stockQty)} ${p.unit}`, !p.active && <Badge key="b">Inactif</Badge>],
        }))}
      />
    </>
  );
}
