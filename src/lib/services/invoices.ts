import type { Tx } from "../db";
import { BusinessError } from "../errors";
import { D } from "../money";
import type { PaymentInput } from "../validation";
import { lock, nextNumber, today } from "./common";
import { returnSaleGoods } from "./sales";

export type InvoiceLine = {
  sku: string;
  name: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  vatRate: string;
  totalHT: string;
};

export async function issueInvoice(tx: Tx, saleId: number, dueDays = 30) {
  await lock(tx, "Sale", saleId);
  const sale = await tx.sale.findUniqueOrThrow({
    where: { id: saleId },
    include: { customer: true, invoices: true, lines: { include: { product: true }, orderBy: { id: "asc" } } },
  });
  if (sale.status !== "DELIVERED") throw new BusinessError("Validez la livraison avant de facturer.");
  if (sale.invoices.length) throw new BusinessError("Cette vente est déjà facturée.");
  const settings = await tx.settings.findUniqueOrThrow({ where: { id: 1 } });
  const date = today();
  const dueDate = new Date(date.getTime() + dueDays * 86_400_000);
  const { companyName, address, city, phone, email, taxId, tradeRegister, bankAccount, currency, invoiceFooter } = settings;
  const c = sale.customer;
  const lines: InvoiceLine[] = sale.lines.map((l) => ({
    sku: l.product.sku,
    name: l.product.name,
    unit: l.product.unit,
    quantity: l.quantity.toString(),
    unitPrice: l.unitPrice.toFixed(2),
    vatRate: l.vatRate.toString(),
    totalHT: l.totalHT.toFixed(2),
  }));
  return tx.invoice.create({
    data: {
      number: await nextNumber(tx, "FAC", date),
      saleId,
      customerId: c.id,
      date,
      dueDate,
      totalHT: sale.totalHT,
      totalVAT: sale.totalVAT,
      totalTTC: sale.totalTTC,
      seller: { companyName, address, city, phone, email, taxId, tradeRegister, bankAccount, currency, invoiceFooter },
      buyer: { name: c.name, address: c.address, city: c.city, phone: c.phone, email: c.email, taxId: c.taxId },
      lines,
    },
  });
}

async function locked(tx: Tx, id: number) {
  await lock(tx, "Invoice", id);
  return tx.invoice.findUniqueOrThrow({ where: { id }, include: { creditNote: true } });
}

export async function payInvoice(tx: Tx, id: number, p: PaymentInput) {
  const invoice = await locked(tx, id);
  if (invoice.type !== "INVOICE" || invoice.status !== "ISSUED") {
    throw new BusinessError("Cette facture n’attend aucun règlement.");
  }
  const paid = invoice.paidAmount.add(D(p.amount));
  if (paid.gt(invoice.totalTTC)) throw new BusinessError("Le montant dépasse le reste à payer.");
  await tx.payment.create({ data: { invoiceId: id, ...p } });
  await tx.invoice.update({
    where: { id },
    data: { paidAmount: paid, status: paid.eq(invoice.totalTTC) ? "PAID" : "ISSUED" },
  });
}

/** Issued invoices are never deleted: a credit note cancels them and the goods return to stock. */
export async function creditInvoice(tx: Tx, id: number) {
  const invoice = await locked(tx, id);
  if (invoice.type !== "INVOICE" || invoice.status === "CANCELLED") {
    throw new BusinessError("Cette facture ne peut pas être annulée.");
  }
  if (invoice.paidAmount.gt(0)) {
    throw new BusinessError("Facture déjà réglée en tout ou partie : le remboursement n’est pas encore géré.");
  }
  const date = today();
  const note = await tx.invoice.create({
    data: {
      number: await nextNumber(tx, "AVR", date),
      type: "CREDIT_NOTE",
      saleId: invoice.saleId,
      customerId: invoice.customerId,
      date,
      dueDate: date,
      totalHT: invoice.totalHT.neg(),
      totalVAT: invoice.totalVAT.neg(),
      totalTTC: invoice.totalTTC.neg(),
      seller: invoice.seller!,
      buyer: invoice.buyer!,
      lines: invoice.lines!,
      originalId: invoice.id,
    },
  });
  await tx.invoice.update({ where: { id }, data: { status: "CANCELLED" } });
  await returnSaleGoods(tx, invoice.saleId, note.number);
  return note;
}
