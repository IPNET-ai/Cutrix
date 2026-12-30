import { z } from "zod";

const num = (label: string, { min = 0, decimals = 2, positive = false } = {}) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/\s/g, "").replace(",", "."))
    .refine((v) => new RegExp(`^-?\\d{1,9}(\\.\\d{1,${decimals}})?$`).test(v), `${label} : nombre invalide (${decimals} décimales au plus)`)
    .refine((v) => (positive ? Number(v) > 0 : Number(v) >= min), `${label} : valeur trop faible`);

const text = (max = 200) => z.string().trim().max(max, "Texte trop long").default("");
const required = (label: string) => z.string().trim().min(1, `${label} est obligatoire`).max(200);
const email = z.union([z.literal(""), z.email("Adresse e-mail invalide")]).default("");
const rate = num("TVA").refine((v) => Number(v) <= 100, "TVA : 100 % au maximum");

export const productSchema = z.object({
  sku: required("La référence"),
  name: required("La désignation"),
  unit: required("L’unité"),
  purchasePrice: num("Prix d’achat"),
  salePrice: num("Prix de vente"),
  vatRate: rate,
  minStock: num("Stock minimum", { decimals: 3 }),
});

export const partySchema = z.object({
  name: required("Le nom"),
  email,
  phone: text(50),
  address: text(300),
  city: text(100),
  taxId: text(50),
});

export const lineSchema = z.object({
  productId: z.coerce.number().int().positive("Choisissez un produit"),
  quantity: num("Quantité", { positive: true, decimals: 3 }),
  unitPrice: num("Prix unitaire"),
  vatRate: rate,
});

export const documentSchema = z.object({
  partyId: z.coerce.number().int().positive("Choisissez un tiers"),
  date: z.iso.date("Date invalide"),
  notes: text(1000),
  lines: z.array(lineSchema).min(1, "Ajoutez au moins une ligne"),
});

export const paymentSchema = z.object({
  amount: num("Montant", { positive: true }),
  method: z.enum(["CASH", "TRANSFER", "CHEQUE", "CARD"]),
  reference: text(100),
});

export const settingsSchema = z.object({
  appName: required("Le nom de l’application"),
  companyName: required("La raison sociale"),
  address: text(300),
  city: text(100),
  phone: text(50),
  email,
  taxId: text(50),
  tradeRegister: text(50),
  bankAccount: text(80),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Devise : code de 3 lettres (MAD, EUR…)"),
  defaultVatRate: rate,
  invoiceFooter: text(500),
});

export const adjustmentSchema = z.object({
  productId: z.coerce.number().int().positive("Choisissez un produit"),
  counted: num("Quantité comptée", { decimals: 3 }),
  reason: required("Le motif"),
});

export type DocumentInput = z.infer<typeof documentSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
