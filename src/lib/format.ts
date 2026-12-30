type Num = { toString(): string } | number | string;

export const money = (v: Num, currency = "") =>
  `${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v))}${currency && ` ${currency}`}`;
export const qty = (v: Num) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(Number(v));
export const day = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "UTC" });

export const PAYMENT_METHODS = { TRANSFER: "Virement", CASH: "Espèces", CHEQUE: "Chèque", CARD: "Carte" } as const;
export const PURCHASE_STATUS = { DRAFT: "Brouillon", RECEIVED: "Réceptionné", CANCELLED: "Annulé" } as const;
export const SALE_STATUS = { DRAFT: "Brouillon", DELIVERED: "Livrée", CANCELLED: "Annulée" } as const;
export const INVOICE_STATUS = { ISSUED: "À régler", PAID: "Réglée", CANCELLED: "Annulée" } as const;
export const MOVEMENT_TYPE = { PURCHASE: "Réception", SALE: "Livraison", RETURN: "Retour", ADJUSTMENT: "Inventaire" } as const;
