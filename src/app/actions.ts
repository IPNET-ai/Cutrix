"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import * as auth from "@/lib/auth";
import { db, type Tx } from "@/lib/db";
import { BusinessError } from "@/lib/errors";
import * as invoices from "@/lib/services/invoices";
import * as purchases from "@/lib/services/purchases";
import * as sales from "@/lib/services/sales";
import { adjustStock } from "@/lib/services/stock";
import * as v from "@/lib/validation";

export type State = { error?: string; ok?: string };

/** Turns expected failures into a French message; lets redirects and real bugs through. */
async function guard(fn: () => Promise<State | void>): Promise<State> {
  try {
    const result = await fn();
    revalidatePath("/", "layout");
    return result ?? { ok: "Enregistré." };
  } catch (e) {
    if (e instanceof BusinessError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0].message };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "Cette référence existe déjà." };
    }
    throw e;
  }
}

/** Every mutation except login goes through here: authenticated, then in one transaction. */
async function mutate(fn: (tx: Tx) => Promise<unknown>) {
  await auth.requireAdmin();
  return db.$transaction(fn);
}

const fields = (form: FormData) => Object.fromEntries(form) as Record<string, string>;
const idOf = (form: FormData) => z.coerce.number().int().positive().parse(form.get("id"));
const documentOf = (form: FormData) =>
  v.documentSchema.parse({ ...fields(form), lines: JSON.parse(String(form.get("lines") || "[]")) });

export async function loginAction(_: State, form: FormData) {
  return guard(async () => {
    await auth.login(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
    redirect("/");
  });
}

export async function logoutAction() {
  await auth.logout();
  redirect("/login");
}

export async function saveProduct(_: State, form: FormData) {
  return guard(async () => {
    const data = v.productSchema.parse(fields(form));
    const id = Number(form.get("id")) || 0;
    await mutate((tx) =>
      id
        ? tx.product.update({ where: { id }, data: { ...data, active: form.get("active") === "on" } })
        : tx.product.create({ data }),
    );
    if (!id) redirect("/produits");
  });
}

export async function saveParty(_: State, form: FormData) {
  return guard(async () => {
    const data = v.partySchema.parse(fields(form));
    const id = Number(form.get("id")) || 0;
    const kind = z.enum(["clients", "fournisseurs"]).parse(form.get("kind"));
    const all = { ...data, active: id ? form.get("active") === "on" : true };
    await mutate(async (tx) => {
      if (kind === "clients") return id ? tx.customer.update({ where: { id }, data: all }) : tx.customer.create({ data: all });
      return id ? tx.supplier.update({ where: { id }, data: all }) : tx.supplier.create({ data: all });
    });
    if (!id) redirect(`/${kind}`);
  });
}

export async function createPurchase(_: State, form: FormData) {
  return guard(async () => {
    const input = documentOf(form);
    await auth.requireAdmin();
    const created = await db.$transaction((tx) => purchases.createPurchase(tx, input));
    redirect(`/achats/${created.id}`);
  });
}

export async function createSale(_: State, form: FormData) {
  return guard(async () => {
    const input = documentOf(form);
    await auth.requireAdmin();
    const created = await db.$transaction((tx) => sales.createSale(tx, input));
    redirect(`/ventes/${created.id}`);
  });
}

export async function purchaseStep(_: State, form: FormData) {
  return guard(async () => {
    const step = z.enum(["receive", "cancel"]).parse(form.get("step"));
    const id = idOf(form);
    await mutate((tx) => (step === "receive" ? purchases.receivePurchase(tx, id) : purchases.cancelPurchase(tx, id)));
    return { ok: step === "receive" ? "Achat réceptionné, stock mis à jour." : "Achat annulé." };
  });
}

export async function saleStep(_: State, form: FormData) {
  return guard(async () => {
    const step = z.enum(["deliver", "cancel", "invoice"]).parse(form.get("step"));
    const id = idOf(form);
    if (step === "invoice") {
      await auth.requireAdmin();
      const invoice = await db.$transaction((tx) => invoices.issueInvoice(tx, id));
      redirect(`/factures/${invoice.id}`);
    }
    await mutate((tx) => (step === "deliver" ? sales.deliverSale(tx, id) : sales.cancelSale(tx, id)));
    return { ok: step === "deliver" ? "Livraison validée, stock mis à jour." : "Vente annulée." };
  });
}

export async function addPayment(_: State, form: FormData) {
  return guard(async () => {
    const payment = v.paymentSchema.parse(fields(form));
    const id = idOf(form);
    const target = z.enum(["invoice", "purchase"]).parse(form.get("target"));
    await mutate((tx) =>
      target === "invoice" ? invoices.payInvoice(tx, id, payment) : purchases.paySupplier(tx, id, payment),
    );
    return { ok: "Règlement enregistré." };
  });
}

export async function creditAction(_: State, form: FormData) {
  return guard(async () => {
    const id = idOf(form);
    await auth.requireAdmin();
    const note = await db.$transaction((tx) => invoices.creditInvoice(tx, id));
    redirect(`/factures/${note.id}`);
  });
}

export async function adjustAction(_: State, form: FormData) {
  return guard(async () => {
    const { productId, counted, reason } = v.adjustmentSchema.parse(fields(form));
    await mutate((tx) => adjustStock(tx, productId, counted, reason));
    return { ok: "Stock ajusté." };
  });
}

export async function saveSettings(_: State, form: FormData) {
  return guard(async () => {
    const data = v.settingsSchema.parse(fields(form));
    await mutate((tx) => tx.settings.update({ where: { id: 1 }, data }));
  });
}

export async function changePassword(_: State, form: FormData) {
  return guard(async () => {
    const admin = await auth.requireAdmin();
    const next = String(form.get("next") ?? "");
    if (next.length < 10) throw new BusinessError("Nouveau mot de passe : 10 caractères au moins.");
    if (!(await bcrypt.compare(String(form.get("current") ?? ""), admin.passwordHash))) {
      throw new BusinessError("Mot de passe actuel incorrect.");
    }
    await db.admin.update({ where: { id: 1 }, data: { passwordHash: await bcrypt.hash(next, 12) } });
    await db.session.deleteMany();
    await auth.createSession();
    return { ok: "Mot de passe modifié." };
  });
}
