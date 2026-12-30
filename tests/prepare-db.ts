// Drops and rebuilds the TEST database from the migrations, so every run also proves they apply cleanly.
import "dotenv/config";
import { execSync } from "node:child_process";
import pg from "pg";

const url = new URL(process.env.TEST_DATABASE_URL ?? "postgresql://cutrix:cutrix_local@localhost:5432/cutrix_test");
const name = url.pathname.slice(1);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !name.endsWith("_test")) {
  throw new Error("Refus : la base de test doit être locale et se terminer par _test.");
}
const admin = new URL(url);
admin.pathname = "/postgres";
const client = new pg.Client({ connectionString: admin.href });
await client.connect();
await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
await client.query(`CREATE DATABASE "${name}"`);
await client.end();
execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url.href } });
