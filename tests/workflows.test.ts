import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { computeTotals } from "@/lib/money";
import { creditInvoice, issueInvoice, payInvoice } from "@/lib/services/invoices";
import { cancelPurchase, createPurchase, paySupplier, receivePurchase } from "@/lib/services/purchases";
import { cancelSale, createSale, deliverSale } from "@/lib/services/sales";
import { adjustStock } from "@/lib/services/stock";
import { documentSchema } from "@/lib/validation";

const tx = db.$transaction.bind(db);
let supplierId: number, customerId: number, productId: number;

const doc = (partyId: number, quantity: string, unitPrice: string, pid = productId) =>
  documentSchema.parse({ partyId, date: "2026-12-30", lines: [{ productId: pid, quantity, unitPrice, vatRate: "20" }] });
const product = () => db.product.findUniqueOrThrow({ where: { id: productId } });
const buy = async (quantity: string, price: string) => {
  const p = await tx((t) => createPurchase(t, doc(supplierId, quantity, price)));
  await tx((t) => receivePurchase(t, p.id));
  return p;
};
const sell = async (quantity: string) => {
  const s = await tx((t) => createSale(t, doc(customerId, quantity, "25")));
  await tx((t) => deliverSale(t, s.id));
  return s;
};
const pay = (amount: string) => ({ amount, method: "TRANSFER" as const, reference: "" });

beforeAll(async () => {
  await db.settings.create({ data: { id: 1 } });
});
beforeEach(async () => {
  await db.$executeRawUnsafe(
    'TRUNCATE "Payment","SupplierPayment","Invoice","SaleLine","Sale","PurchaseLine","Purchase","StockMovement","Product","Customer","Supplier","Counter" RESTART IDENTITY CASCADE',
  );
  supplierId = (await db.supplier.create({ data: { name: "Fournisseur" } })).id;
  customerId = (await db.customer.create({ data: { name: "Client" } })).id;
  productId = (await db.product.create({ data: { sku: "P1", name: "Produit 1" } })).id;
});
afterAll(() => db.$disconnect());

describe("montants", () => {
  it("arrondit chaque ligne au centime", () => {
    const t = computeTotals([{ productId: 1, quantity: "3", unitPrice: "0.335", vatRate: "20" }]);
    expect([t.totalHT, t.totalVAT, t.totalTTC].map(String)).toEqual(["1.01", "0.2", "1.21"]);
  });
  it("refuse une quantité nulle ou négative et un document vide", () => {
    expect(() => doc(1, "0", "1")).toThrow();
    expect(() => doc(1, "-2", "1")).toThrow();
    expect(() => documentSchema.parse({ partyId: 1, date: "2026-12-30", lines: [] })).toThrow();
  });
});

describe("achats", () => {
  it("la réception entre le stock au coût moyen pondéré, une seule fois", async () => {
    const first = await buy("10", "10");
    await buy("10", "20");
    expect((await product()).stockQty.toString()).toBe("20");
    expect((await product()).avgCost.toString()).toBe("15");
    await expect(tx((t) => receivePurchase(t, first.id))).rejects.toThrow("brouillon");
    await expect(tx((t) => cancelPurchase(t, first.id))).rejects.toThrow("brouillon");
  });

  it("deux réceptions simultanées n’entrent le stock qu’une fois", async () => {
    const p = await tx((t) => createPurchase(t, doc(supplierId, "5", "10")));
    const results = await Promise.allSettled([tx((t) => receivePurchase(t, p.id)), tx((t) => receivePurchase(t, p.id))]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await product()).stockQty.toString()).toBe("5");
  });

  it("limite les règlements fournisseur au montant dû", async () => {
    const p = await buy("10", "10");
    await tx((t) => paySupplier(t, p.id, pay("100")));
    await expect(tx((t) => paySupplier(t, p.id, pay("20.01")))).rejects.toThrow("reste à payer");
    await tx((t) => paySupplier(t, p.id, pay("20")));
    expect((await db.purchase.findUniqueOrThrow({ where: { id: p.id } })).paidAmount.toString()).toBe("120");
  });
});

describe("ventes et factures", () => {
  it("achat → vente → livraison → facture → règlement", async () => {
    await buy("10", "10");
    const sale = await sell("4");
    expect((await product()).stockQty.toString()).toBe("6");
    const invoice = await tx((t) => issueInvoice(t, sale.id));
    expect(invoice.number).toBe(`FAC-${new Date().getUTCFullYear()}-00001`);
    expect(invoice.totalTTC.toString()).toBe("120");
    await tx((t) => payInvoice(t, invoice.id, pay("50")));
    await expect(tx((t) => payInvoice(t, invoice.id, pay("70.01")))).rejects.toThrow("reste à payer");
    await tx((t) => payInvoice(t, invoice.id, pay("70")));
    expect((await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).status).toBe("PAID");
    await expect(tx((t) => creditInvoice(t, invoice.id))).rejects.toThrow("réglée");
  });

  it("refuse de livrer plus que le stock, sans rien modifier", async () => {
    await buy("3", "10");
    const sale = await tx((t) => createSale(t, doc(customerId, "4", "25")));
    await expect(tx((t) => deliverSale(t, sale.id))).rejects.toThrow("Stock insuffisant");
    expect((await product()).stockQty.toString()).toBe("3");
    expect((await db.sale.findUniqueOrThrow({ where: { id: sale.id } })).status).toBe("DRAFT");
    await expect(tx((t) => issueInvoice(t, sale.id))).rejects.toThrow("livraison");
  });

  it("deux livraisons simultanées ne vendent pas le même stock", async () => {
    await buy("5", "10");
    const a = await tx((t) => createSale(t, doc(customerId, "4", "25")));
    const b = await tx((t) => createSale(t, doc(customerId, "4", "25")));
    const results = await Promise.allSettled([tx((t) => deliverSale(t, a.id)), tx((t) => deliverSale(t, b.id))]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await product()).stockQty.toString()).toBe("1");
  });

  it("une facture ne change pas quand le client change, et ne s’émet qu’une fois", async () => {
    await buy("10", "10");
    const sale = await sell("1");
    const invoice = await tx((t) => issueInvoice(t, sale.id));
    await db.customer.update({ where: { id: customerId }, data: { name: "Autre nom" } });
    expect((await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).buyer).toMatchObject({ name: "Client" });
    await expect(tx((t) => issueInvoice(t, sale.id))).rejects.toThrow("déjà facturée");
    await expect(tx((t) => cancelSale(t, sale.id))).rejects.toThrow("avoir");
  });

  it("l’avoir annule la facture et remet la marchandise en stock", async () => {
    await buy("10", "10");
    const sale = await sell("4");
    const invoice = await tx((t) => issueInvoice(t, sale.id));
    const note = await tx((t) => creditInvoice(t, invoice.id));
    expect(note.totalTTC.toString()).toBe("-120");
    expect((await product()).stockQty.toString()).toBe("10");
    await expect(tx((t) => creditInvoice(t, invoice.id))).rejects.toThrow();
    await expect(tx((t) => payInvoice(t, invoice.id, pay("1")))).rejects.toThrow();
  });
});

describe("inventaire", () => {
  it("ajuste le stock et trace le mouvement", async () => {
    await buy("10", "10");
    await tx((t) => adjustStock(t, productId, "7", "Casse"));
    const last = await db.stockMovement.findFirstOrThrow({ orderBy: { id: "desc" } });
    expect([last.type, last.quantity.toString(), last.balance.toString()]).toEqual(["ADJUSTMENT", "-3", "7"]);
  });
});
