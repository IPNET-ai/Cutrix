import { Prisma } from "@/generated/prisma/client";

export const D = (v: ConstructorParameters<typeof Prisma.Decimal>[0]) => new Prisma.Decimal(v);
export const round2 = (v: Prisma.Decimal) => v.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

export type LineInput = { productId: number; quantity: string; unitPrice: string; vatRate: string };

/** Line amounts are rounded to 2 decimals, then summed. VAT is computed per line. */
export function computeTotals(lines: LineInput[]) {
  let totalHT = D(0);
  let totalVAT = D(0);
  const computed = lines.map((l) => {
    const ht = round2(D(l.quantity).mul(l.unitPrice));
    totalHT = totalHT.add(ht);
    totalVAT = totalVAT.add(round2(ht.mul(l.vatRate).div(100)));
    return { ...l, totalHT: ht };
  });
  return { lines: computed, totalHT, totalVAT, totalTTC: totalHT.add(totalVAT) };
}
