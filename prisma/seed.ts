import "dotenv/config";
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

await db.settings.upsert({ where: { id: 1 }, create: {}, update: {} });
if (await db.admin.findUnique({ where: { id: 1 } })) {
  console.log("Administrateur déjà présent : rien à faire.");
} else {
  if (!email || !password || password.length < 10) {
    throw new Error("Définissez ADMIN_EMAIL et ADMIN_PASSWORD (10 caractères au moins).");
  }
  await db.admin.create({ data: { id: 1, email, passwordHash: await bcrypt.hash(password, 12) } });
  console.log(`Administrateur créé : ${email}`);
}
await db.$disconnect();
