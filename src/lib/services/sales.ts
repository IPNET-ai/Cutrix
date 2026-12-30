import type { Tx } from "../db";
import { BusinessError } from "../errors";
import { computeTotals } from "../money";
import type { DocumentInput } from "../validation";
import { lock, nextNumber } from "./common";
import { moveStock } from "./stock";

export async function createSale(tx: Tx, input: DocumentInput) {
  const { lines, ...totals } = computeTotals(input.lines);
  const date = new Date(input.date);
  return tx.sale.create({
    data: {
      number: await nextNumber(tx, "VTE", date),
      customerId: input.partyId,
      date,
      notes: input.notes,
      ...totals,
      lines: { create: lines },
    },
  });
}

async function locked(tx: Tx, id: number) {
  await lock(tx, "Sale", id);
  return tx.sale.findUniqueOrThrow({
    where: { id },
    include: { lines: { orderBy: { productId: "asc" } }, invoices: true },
  });
}

export async function deliverSale(tx: Tx, id: number) {
  const sale = await locked(tx, id);
  if (sale.status !== "DRAFT") throw new BusinessError("Seule une vente en brouillon peut être livrée.");
  for (const line of sale.lines) {
    const { unitCost } = await moveStock(tx, {
      productId: line.productId,
      quantity: line.quantity.neg(),
      type: "SALE",
      reference: sale.number,
    });
    await tx.saleLine.update({ where: { id: line.id }, data: { unitCost } });
  }
  await tx.sale.update({ where: { id }, data: { status: "DELIVERED", deliveredAt: new Date() } });
}

/** Puts delivered goods back in stock and closes the sale. */
export async function returnSaleGoods(tx: Tx, id: number, reference: string) {
  const sale = await locked(tx, id);
  if (sale.status === "DELIVERED") {
    for (const line of sale.lines) {
      await moveStock(tx, {
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
        type: "RETURN",
        reference,
      });
    }
  }
  await tx.sale.update({ where: { id }, data: { status: "CANCELLED" } });
}

export async function cancelSale(tx: Tx, id: number) {
  const sale = await locked(tx, id);
  if (sale.status === "CANCELLED") throw new BusinessError("Cette vente est déjà annulée.");
  if (sale.invoices.length) throw new BusinessError("Vente facturée : annulez-la par un avoir depuis la facture.");
  await returnSaleGoods(tx, id, sale.number);
}
