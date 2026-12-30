import type { Prisma, MovementType } from "@/generated/prisma/client";
import type { Tx } from "../db";
import { BusinessError } from "../errors";
import { D } from "../money";
import { lock } from "./common";

/**
 * The only place that changes stock. Incoming goods (positive quantity) update the
 * weighted average cost; outgoing goods leave it unchanged.
 */
export async function moveStock(
  tx: Tx,
  m: { productId: number; quantity: Prisma.Decimal; type: MovementType; reference: string; unitCost?: Prisma.Decimal },
) {
  await lock(tx, "Product", m.productId);
  const product = await tx.product.findUniqueOrThrow({ where: { id: m.productId } });
  const balance = product.stockQty.add(m.quantity);
  if (balance.lt(0)) {
    throw new BusinessError(`Stock insuffisant pour « ${product.name} » : ${product.stockQty} disponible(s).`);
  }
  const unitCost = m.unitCost ?? product.avgCost;
  let avgCost = product.avgCost;
  if (m.quantity.gt(0) && balance.gt(0)) {
    avgCost = product.stockQty.mul(product.avgCost).add(m.quantity.mul(unitCost)).div(balance).toDecimalPlaces(4);
  }
  await tx.product.update({ where: { id: product.id }, data: { stockQty: balance, avgCost } });
  await tx.stockMovement.create({
    data: { productId: product.id, type: m.type, quantity: m.quantity, unitCost, balance, reference: m.reference },
  });
  return { unitCost };
}

/** Inventory count: set the stock to what was physically counted. */
export async function adjustStock(tx: Tx, productId: number, counted: string, reason: string) {
  await lock(tx, "Product", productId);
  const product = await tx.product.findUniqueOrThrow({ where: { id: productId } });
  const delta = D(counted).sub(product.stockQty);
  if (delta.isZero()) throw new BusinessError("La quantité comptée est identique au stock actuel.");
  // A first count of a never-purchased product is valued at its catalogue purchase price.
  const unitCost = product.avgCost.isZero() ? product.purchasePrice : product.avgCost;
  await moveStock(tx, { productId, quantity: delta, type: "ADJUSTMENT", reference: reason, unitCost });
}
