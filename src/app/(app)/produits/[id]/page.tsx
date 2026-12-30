import { notFound } from "next/navigation";
import { saveProduct } from "@/app/actions";
import { ActionForm } from "@/components/forms";
import { Title } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const product = id === "nouveau" ? null : await db.product.findUnique({ where: { id: Number(id) || 0 } });
  if (id !== "nouveau" && !product) notFound();
  const { defaultVatRate } = await getSettings();
  const field = (name: string, label: string, value: string, required = true) => (
    <label className="field">{label}<input name={name} defaultValue={value} required={required} inputMode={/Price|Rate|Stock/.test(name) ? "decimal" : "text"} /></label>
  );
  return (
    <>
      <Title>{product ? product.name : "Nouveau produit"}</Title>
      <ActionForm action={saveProduct} submit="Enregistrer" className="card grid max-w-3xl gap-4 sm:grid-cols-2">
        {product && <input type="hidden" name="id" value={product.id} />}
        {field("sku", "Référence", product?.sku ?? "")}
        {field("name", "Désignation", product?.name ?? "")}
        {field("unit", "Unité", product?.unit ?? "unité")}
        {field("vatRate", "TVA %", String(product?.vatRate ?? defaultVatRate))}
        {field("purchasePrice", "Prix d’achat HT", String(product?.purchasePrice ?? "0"))}
        {field("salePrice", "Prix de vente HT", String(product?.salePrice ?? "0"))}
        {field("minStock", "Stock minimum (alerte)", String(product?.minStock ?? "0"))}
        {product && (
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={product.active} /> Produit actif</label>
        )}
      </ActionForm>
    </>
  );
}
