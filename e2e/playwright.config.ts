import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dbPath = path.join(root, "data", "e2e.sqlite");

export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:18040",
    headless: true,
    channel: "chrome",
    locale: "pt-BR",
    trace: "off",
  },
  webServer: {
    command: "node --import tsx src/server/main.ts",
    url: "http://127.0.0.1:18040/api/health",
    reuseExistingServer: false,
    timeout: 120_000,
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "18040",
      AZRIK_DB_PATH: dbPath,
      AZRIK_RATE_LIMIT: "1000",
      AZRIK_ORDER_RATE_LIMIT: "1000",
      AZRIK_BASE_URL: "http://127.0.0.1:18040",
      AZRIK_MAIL_MODE: "log",
      AZRIK_SESSION_SECRET: "e2e-secret-azrik-nao-usar-em-producao",
      AZRIK_ORDER_COOLDOWN_SECONDS: "0",
      AZRIK_RESET_DB: "1",
      AZRIK_SEED: "1",
    },
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
});
