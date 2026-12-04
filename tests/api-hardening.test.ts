import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { WebSocket } from "ws";
import { buildApp } from "../src/server/app.js";
import { loadConfig } from "../src/server/config.js";
import type { FastifyInstance } from "fastify";

function cookieHeader(setCookie: string | string[] | undefined): string {
  if (!setCookie) return "";
  const arr = Array.isArray(setCookie) ? setCookie : [setCookie];
  return arr.map((c) => c.split(";")[0]).join("; ");
}

async function makeApp(opts: Record<string, string> = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comande-test-"));
  const dbPath = path.join(dir, "test.sqlite");
  const config = loadConfig({
    NODE_ENV: "test",
    PORT: "0",
    COMANDE_DB_PATH: dbPath,
    COMANDE_BASE_URL: "http://127.0.0.1:3000",
    COMANDE_RATE_LIMIT: "1000",
    COMANDE_SESSION_SECRET: "test-secret-hardening",
    COMANDE_MAIL_MODE: "log",
    COMANDE_RESET_DB: "1",
    COMANDE_SEED: "0",
    COMANDE_ORDER_COOLDOWN_SECONDS: "20",
    ...opts,
  });
  config.rateLimitPerMinute = Number(opts.COMANDE_RATE_LIMIT ?? "1000");
  config.orderCooldownSeconds = Number(opts.COMANDE_ORDER_COOLDOWN_SECONDS ?? "20");
  config.resetDb = true;
  config.seed = false;
  config.dbPath = dbPath;
  const app = await buildApp(config);
  return { app, config, dir };
}

async function register(app: FastifyInstance, data: { name: string; email: string; password: string; establishmentName: string; slug: string }) {
  const reg = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    payload: { name: data.name, email: data.email, password: data.password, establishmentName: data.establishmentName, city: "São Paulo" },
  });
  expect(reg.statusCode).toBe(201);
  const cookie = cookieHeader(reg.headers["set-cookie"]);
  await app.inject({
    method: "PATCH",
    url: "/api/establishment",
    headers: { cookie },
    payload: { name: data.establishmentName, slug: data.slug, city: "São Paulo", whatsapp: null, isOpen: true, serviceFeePercent: 0, kdsAttentionMin: 10, kdsLateMin: 20 },
  });
  const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
  return { cookie, user: me.json().user as { id: number; email: string; name: string }, establishment: me.json().establishment as { id: number; slug: string } };
}

async function setupMenu(app: FastifyInstance, cookie: string) {
  const cat = await app.inject({ method: "POST", url: "/api/categories", headers: { cookie }, payload: { name: "Lanches" } });
  const categoryId = cat.json().category.id as number;
  const item = await app.inject({ method: "POST", url: `/api/categories/${categoryId}/items`, headers: { cookie }, payload: { categoryId, name: "Pão com picanha", description: "bom", priceCents: 2890, tags: [], available: true } });
  const itemId = item.json().item.id as number;
  const group = await app.inject({ method: "POST", url: `/api/items/${itemId}/option-groups`, headers: { cookie }, payload: { name: "Pão", kind: "unica", minChoices: 1, maxChoices: 1 } });
  const groupId = group.json().optionGroup.id as number;
  const opt1 = await app.inject({ method: "POST", url: `/api/option-groups/${groupId}/options`, headers: { cookie }, payload: { name: "Francês", priceCents: 0 } });
  const opt2 = await app.inject({ method: "POST", url: `/api/option-groups/${groupId}/options`, headers: { cookie }, payload: { name: "Pão de leite", priceCents: 200 } });
  const extraGroup = await app.inject({ method: "POST", url: `/api/items/${itemId}/option-groups`, headers: { cookie }, payload: { name: "Adicionais", kind: "multipla", minChoices: 0, maxChoices: 2 } });
  const extraGroupId = extraGroup.json().optionGroup.id as number;
  const extra1 = await app.inject({ method: "POST", url: `/api/option-groups/${extraGroupId}/options`, headers: { cookie }, payload: { name: "Queijo", priceCents: 400 } });
  const extra2 = await app.inject({ method: "POST", url: `/api/option-groups/${extraGroupId}/options`, headers: { cookie }, payload: { name: "Bacon", priceCents: 500 } });
  const table = await app.inject({ method: "POST", url: "/api/tables", headers: { cookie }, payload: { name: "Mesa 01" } });
  const tableId = table.json().table.id as number;
  const tables = await app.inject({ method: "GET", url: "/api/tables", headers: { cookie } });
  const tableRow = (tables.json().tables as Array<{ id: number; code: string; name: string }>).find((t) => t.id === tableId)!;
  return { categoryId, itemId, groupId, optionIds: [opt1.json().option.id as number, opt2.json().option.id as number], extraOptionIds: [extra1.json().option.id as number, extra2.json().option.id as number], tableId, tableCode: tableRow.code };
}

async function waitForMessage(ws: WebSocket, predicate: (data: Record<string, unknown>) => boolean, timeoutMs = 4000): Promise<Record<string, unknown>> {
  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error("timeout esperando mensagem WS")); }, timeoutMs);
    function onMessage(raw: WebSocket.RawData) {
      const data = JSON.parse(String(raw)) as Record<string, unknown>;
      if (predicate(data)) { cleanup(); resolve(data); }
    }
    function onError(err: Error) { cleanup(); reject(err); }
    function cleanup() { clearTimeout(timer); ws.off("message", onMessage); ws.off("error", onError); }
    ws.on("message", onMessage);
    ws.on("error", onError);
  });
}

describe("auth e recuperação de senha", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => { ctx = await makeApp(); });
  afterEach(async () => { await ctx.app.close(); fs.rmSync(ctx.dir, { recursive: true, force: true }); });

  it("rejeita login com senha errada", async () => {
    await register(ctx.app, { name: "Ana", email: "ana@login.com", password: "segredo123", establishmentName: "Casa", slug: "casa-login" });
    const res = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "ana@login.com", password: "errada123" } });
    expect(res.statusCode).toBe(401);
    expect(res.json().message).toMatch(/E-mail ou senha incorretos/);
  });

  it("recuperação de senha completa: pede, lê e-mail do log, redefine, rejeita token expirado/reutilizado e bloqueia senha antiga", async () => {
    await register(ctx.app, { name: "Ana", email: "ana@reset.com", password: "segredo123", establishmentName: "Casa", slug: "casa-reset" });
    const forgot = await ctx.app.inject({ method: "POST", url: "/api/auth/forgot-password", payload: { email: "ana@reset.com" } });
    expect(forgot.statusCode).toBe(200);
    const sent = ctx.app.deps.mailer.sent();
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("ana@reset.com");
    expect(sent[0]!.subject).toMatch(/Redefinição de senha/);
    const token = decodeURIComponent(sent[0]!.text.match(/token=([A-Za-z0-9_-]+)/)![1]!);

    const reset = await ctx.app.inject({ method: "POST", url: "/api/auth/reset-password", payload: { token, password: "nova-senha-123" } });
    expect(reset.statusCode).toBe(200);

    const oldPwd = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "ana@reset.com", password: "segredo123" } });
    expect(oldPwd.statusCode).toBe(401);
    const newPwd = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "ana@reset.com", password: "nova-senha-123" } });
    expect(newPwd.statusCode).toBe(200);

    const reused = await ctx.app.inject({ method: "POST", url: "/api/auth/reset-password", payload: { token, password: "outra-senha-999" } });
    expect(reused.statusCode).toBe(400);
    expect(reused.json().message).toMatch(/inválido|expirou/);
  });

  it("recusa token de redefinição expirado", async () => {
    const { app, dir } = ctx;
    await register(app, { name: "Ana", email: "exp@reset.com", password: "segredo123", establishmentName: "Casa", slug: "casa-exp" });
    await app.inject({ method: "POST", url: "/api/auth/forgot-password", payload: { email: "exp@reset.com" } });
    const token = decodeURIComponent(app.deps.mailer.sent()[0]!.text.match(/token=([A-Za-z0-9_-]+)/)![1]!);
    // expira manualmente
    app.deps.db.prepare("UPDATE password_resets SET expires_at = ?").run(new Date(Date.now() - 60_000).toISOString());
    const res = await app.inject({ method: "POST", url: "/api/auth/reset-password", payload: { token, password: "nova-senha-123" } });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toMatch(/inválido|expirou/);
    void dir;
  });

  it("não revela se o e-mail existe no esqueci-senha", async () => {
    const res = await ctx.app.inject({ method: "POST", url: "/api/auth/forgot-password", payload: { email: "naoexiste@x.com" } });
    expect(res.statusCode).toBe(200);
    expect(res.json().message).toMatch(/Se o e-mail estiver cadastrado/);
    expect(ctx.app.deps.mailer.sent()).toHaveLength(0);
  });

  it("altera senha com senha atual correta e invalida sessões antigas exceto a atual", async () => {
    const { cookie } = await register(ctx.app, { name: "Ana", email: "ch@pw.com", password: "segredo123", establishmentName: "Casa", slug: "casa-ch" });
    // segundo login (outra sessão)
    const login2 = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "ch@pw.com", password: "segredo123" } });
    const cookie2 = cookieHeader(login2.headers["set-cookie"]);

    const wrong = await ctx.app.inject({ method: "POST", url: "/api/auth/change-password", headers: { cookie }, payload: { currentPassword: "errada", newPassword: "nova-senha-123" } });
    expect(wrong.statusCode).toBe(400);

    const ok = await ctx.app.inject({ method: "POST", url: "/api/auth/change-password", headers: { cookie }, payload: { currentPassword: "segredo123", newPassword: "nova-senha-123" } });
    expect(ok.statusCode).toBe(200);

    // sessão atual continua válida
    const me = await ctx.app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.json().user?.email).toBe("ch@pw.com");
    // outra sessão foi invalidada
    const me2 = await ctx.app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie: cookie2 } });
    expect(me2.json().user).toBeNull();

    // senha antiga não funciona
    const old = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "ch@pw.com", password: "segredo123" } });
    expect(old.statusCode).toBe(401);
  });

  it("apaga a conta e remove dados do usuário", async () => {
    const { cookie } = await register(ctx.app, { name: "Ana", email: "del@ac.com", password: "segredo123", establishmentName: "Casa Del", slug: "casa-del" });
    const bad = await ctx.app.inject({ method: "POST", url: "/api/auth/delete-account", headers: { cookie }, payload: { password: "errada" } });
    expect(bad.statusCode).toBe(400);

    const ok = await ctx.app.inject({ method: "POST", url: "/api/auth/delete-account", headers: { cookie }, payload: { password: "segredo123" } });
    expect(ok.statusCode).toBe(200);

    const me = await ctx.app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.json().user).toBeNull();

    const login = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "del@ac.com", password: "segredo123" } });
    expect(login.statusCode).toBe(401);
    const userRow = ctx.app.deps.db.prepare("SELECT id FROM users WHERE email = ?").get("del@ac.com");
    expect(userRow).toBeUndefined();
  });
});

describe("rate limit de auth via COMANDE_RATE_LIMIT", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => { ctx = await makeApp({ COMANDE_RATE_LIMIT: "5" }); });
  afterEach(async () => { await ctx.app.close(); fs.rmSync(ctx.dir, { recursive: true, force: true }); });

  it("bloqueia tentativas excessivas de login/registro quando o limite é atingido", async () => {
    // 5 primeiras tentativas passam pelo rate-limit (podem falhar auth, mas não 429)
    for (let i = 0; i < 5; i++) {
      const res = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "x@x.com", password: "errada123" } });
      expect(res.statusCode).not.toBe(429);
    }
    const blocked = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "x@x.com", password: "errada123" } });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error).toBe("rate_limited");
  });
});
