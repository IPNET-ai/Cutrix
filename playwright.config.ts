import "dotenv/config";
import { defineConfig } from "@playwright/test";

// Runs the PRODUCTION build against the disposable test database.
const url = process.env.TEST_DATABASE_URL ?? "postgresql://cutrix:cutrix_local@localhost:5432/cutrix_test";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: { baseURL: "http://localhost:3100", locale: "fr-FR" },
  webServer: {
    command: "tsx tests/prepare-db.ts && tsx prisma/seed.ts && npx next start -p 3100",
    url: "http://localhost:3100/login",
    env: { DATABASE_URL: url, ADMIN_EMAIL: "e2e@cutrix.local", ADMIN_PASSWORD: "e2e-mot-de-passe-local" },
    timeout: 60_000,
  },
});
