import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { buildApp } from "../src/server/app.js";
import { loadConfig } from "../src/server/config.js";

export async function makeTestApp(overrides: Partial<ReturnType<typeof loadConfig>> = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comande-test-"));
  const dbPath = path.join(dir, "test.sqlite");
  const config = loadConfig({
    NODE_ENV: "test",
    PORT: "0",
    COMANDE_DB_PATH: dbPath,
    COMANDE_BASE_URL: "http://127.0.0.1:3000",
    COMANDE_RATE_LIMIT: "1000",
    COMANDE_SESSION_SECRET: "test-secret",
    COMANDE_MAIL_MODE: "log",
    COMANDE_RESET_DB: "1",
    COMANDE_SEED: "0",
    ...overridesToEnv(overrides),
  });
  // apply overrides directly
  Object.assign(config, overrides);
  const app = await buildApp(config);
  return { app, config, dir };
}

function overridesToEnv(_o: Record<string, unknown>): NodeJS.ProcessEnv {
  return {};
}

export async function cleanupTestApp(ctx: { app: { close: () => Promise<unknown> }; dir: string }) {
  await ctx.app.close();
  fs.rmSync(ctx.dir, { recursive: true, force: true });
}

export function cookieHeader(setCookie: string | string[] | undefined): string {
  if (!setCookie) return "";
  const arr = Array.isArray(setCookie) ? setCookie : [setCookie];
  return arr.map((c) => c.split(";")[0]).join("; ");
}
