import { adjustAction } from "@/app/actions";
import { ActionForm } from "@/components/forms";
import { Table, Title } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, MOVEMENT_TYPE, qty } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function Stock() {
  await requireAdmin();
  const [products, movements, { currency }] = await Promise.all([
    db.product.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.stockMovement.findMany({ include: { product: true }, orderBy: { id: "desc" }, take: 100 }),
    getSettings(),
  ]);
  return (
    <>
      <Title>Stock</Title>
      <Table
        head={["Produit", "En stock", "Coût moyen", "Valeur"]}
        empty="Aucun produit."
        rows={products.map((p) => ({ key: p.id, cells: [p.name, `${qty(p.stockQty)} ${p.unit}`, money(p.avgCost, currency), money(p.stockQty.mul(p.avgCost), currency)] }))}
      />
      <h2 className="mb-2 mt-6 font-semibold">Ajustement d’inventaire</h2>
      <ActionForm action={adjustAction} submit="Ajuster le stock" className="card grid gap-3 sm:grid-cols-3">
        <label className="field">
          Produit
          <select name="productId" required defaultValue="">
            <option value="">— Choisir —</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
          </select>
        </label>
        <label className="field">Quantité comptée<input name="counted" inputMode="decimal" required /></label>
        <label className="field">Motif<input name="reason" required /></label>
      </ActionForm>
      <h2 className="mb-2 mt-6 font-semibold">Derniers mouvements</h2>
      <Table
        head={["Date", "Produit", "Type", "Quantité", "Solde", "Référence"]}
        empty="Aucun mouvement."
        rows={movements.map((m) => ({
          key: m.id,
          cells: [m.createdAt.toLocaleDateString("fr-FR"), m.product.name, MOVEMENT_TYPE[m.type], `${m.quantity.gt(0) ? "+" : ""}${qty(m.quantity)}`, qty(m.balance), m.reference],
        }))}
      />
    </>
  );
}
