import { defineConfig } from "@playwright/test";

// Runs against a throw-away Supabase stack. See README, "Tests".
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: process.env.E2E_URL ?? "http://localhost:3000", launchOptions: { executablePath: process.env.CHROME_PATH || undefined }, screenshot: "only-on-failure" },
});
