import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Fallback lets `prisma generate` run at build time without a database.
  datasource: { url: process.env.DATABASE_URL ?? "postgresql://localhost:5432/unset" },
});
