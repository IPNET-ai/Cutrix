import "server-only";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { BusinessError } from "./errors";

const COOKIE = "cutrix_session";
const TTL = 12 * 60 * 60 * 1000;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function login(email: string, password: string) {
  const admin = await db.admin.findUnique({ where: { id: 1 } });
  if (admin?.lockedUntil && admin.lockedUntil > new Date()) {
    throw new BusinessError("Trop d’essais. Réessayez dans 15 minutes.");
  }
  const ok = admin && admin.email === email.trim().toLowerCase() && (await bcrypt.compare(password, admin.passwordHash));
  if (!ok) {
    if (admin) {
      const failed = admin.failedLogins + 1;
      await db.admin.update({
        where: { id: 1 },
        data: failed >= 5 ? { failedLogins: 0, lockedUntil: new Date(Date.now() + 15 * 60_000) } : { failedLogins: failed },
      });
    }
    throw new BusinessError("E-mail ou mot de passe incorrect.");
  }
  await db.admin.update({ where: { id: 1 }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession();
}

export async function createSession() {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({ data: { tokenHash: hash(token), adminId: 1, expiresAt: new Date(Date.now() + TTL) } });
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: https, path: "/", maxAge: TTL / 1000 });
}

export async function currentAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: hash(token) }, include: { admin: true } });
  return session && session.expiresAt > new Date() ? session.admin : null;
}

export async function requireAdmin() {
  return (await currentAdmin()) ?? redirect("/login");
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hash(token) } });
  jar.delete(COOKIE);
}
