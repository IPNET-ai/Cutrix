import type { Tx } from "../db";

/** Gapless sequential numbers: the counter rolls back with the surrounding transaction. */
export async function nextNumber(tx: Tx, prefix: string, date: Date) {
  const key = `${prefix}-${date.getUTCFullYear()}`;
  const { value } = await tx.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${key}-${String(value).padStart(5, "0")}`;
}

/** Row lock so concurrent operations on the same document or product run one at a time. */
export async function lock(tx: Tx, table: "Product" | "Purchase" | "Sale" | "Invoice", id: number) {
  await tx.$queryRawUnsafe(`SELECT id FROM "${table}" WHERE id = $1 FOR UPDATE`, id);
}

export const today = () => new Date(new Date().toISOString().slice(0, 10));
