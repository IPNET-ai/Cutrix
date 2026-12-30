import Link from "next/link";
import { createPurchase, createSale } from "@/app/actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { qty } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { ActionForm } from "./forms";
import { LineEditor } from "./line-editor";
import { Title } from "./ui";

/** New purchase or sale: same form, different party and default price. */
export async function NewDocument({ kind }: { kind: "purchase" | "sale" }) {
  await requireAdmin();
  const buy = kind === "purchase";
  const where = { where: { active: true }, orderBy: { name: "asc" as const } };
  const [parties, products, { currency }] = await Promise.all([
    buy ? db.supplier.findMany(where) : db.customer.findMany(where),
    db.product.findMany(where),
    getSettings(),
  ]);
  const partyLabel = buy ? "Fournisseur" : "Client";
  if (!parties.length || !products.length) {
    return (
      <>
        <Title>{buy ? "Nouvel achat" : "Nouvelle vente"}</Title>
        <p className="card text-sm">
          Créez d’abord <Link className="link" href={buy ? "/fournisseurs/nouveau" : "/clients/nouveau"}>un {partyLabel.toLowerCase()}</Link> et{" "}
          <Link className="link" href="/produits/nouveau">un produit</Link>.
        </p>
      </>
    );
  }
  return (
    <>
      <Title>{buy ? "Nouvel achat" : "Nouvelle vente"}</Title>
      <ActionForm action={buy ? createPurchase : createSale} submit="Enregistrer le brouillon" className="card grid gap-4 sm:grid-cols-2">
        <label className="field">
          {partyLabel}
          <select name="partyId" required defaultValue="">
            <option value="">— Choisir —</option>
            {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="field">Date<input type="date" name="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
        <LineEditor
          currency={currency}
          products={products.map((p) => ({
            id: p.id,
            label: `${p.sku} — ${p.name} (stock ${qty(p.stockQty)})`,
            price: (buy ? p.purchasePrice : p.salePrice).toFixed(2),
            vatRate: p.vatRate.toString(),
          }))}
        />
        <label className="field col-span-full">Notes<textarea name="notes" rows={2} /></label>
      </ActionForm>
    </>
  );
}
