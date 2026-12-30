import type { Tx } from "../db";
import { BusinessError } from "../errors";
import { D, computeTotals } from "../money";
import type { DocumentInput, PaymentInput } from "../validation";
import { lock, nextNumber } from "./common";
import { moveStock } from "./stock";

export async function createPurchase(tx: Tx, input: DocumentInput) {
  const { lines, ...totals } = computeTotals(input.lines);
  const date = new Date(input.date);
  return tx.purchase.create({
    data: {
      number: await nextNumber(tx, "ACH", date),
      supplierId: input.partyId,
      date,
      notes: input.notes,
      ...totals,
      lines: { create: lines },
    },
  });
}

async function locked(tx: Tx, id: number) {
  await lock(tx, "Purchase", id);
  return tx.purchase.findUniqueOrThrow({ where: { id }, include: { lines: { orderBy: { productId: "asc" } } } });
}

export async function receivePurchase(tx: Tx, id: number) {
  const purchase = await locked(tx, id);
  if (purchase.status !== "DRAFT") throw new BusinessError("Seul un achat en brouillon peut être réceptionné.");
  for (const line of purchase.lines) {
    await moveStock(tx, {
      productId: line.productId,
      quantity: line.quantity,
      unitCost: line.unitPrice,
      type: "PURCHASE",
      reference: purchase.number,
    });
  }
  await tx.purchase.update({ where: { id }, data: { status: "RECEIVED", receivedAt: new Date() } });
}

export async function cancelPurchase(tx: Tx, id: number) {
  const purchase = await locked(tx, id);
  if (purchase.status !== "DRAFT") throw new BusinessError("Seul un achat en brouillon peut être annulé.");
  await tx.purchase.update({ where: { id }, data: { status: "CANCELLED" } });
}

export async function paySupplier(tx: Tx, id: number, p: PaymentInput) {
  const purchase = await locked(tx, id);
  if (purchase.status !== "RECEIVED") throw new BusinessError("Réceptionnez l’achat avant de le régler.");
  const paid = purchase.paidAmount.add(D(p.amount));
  if (paid.gt(purchase.totalTTC)) throw new BusinessError("Le montant dépasse le reste à payer.");
  await tx.supplierPayment.create({ data: { purchaseId: id, ...p } });
  await tx.purchase.update({ where: { id }, data: { paidAmount: paid } });
}
