import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import sharp from "sharp";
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
    COMANDE_SESSION_SECRET: "test-secret",
    COMANDE_MAIL_MODE: "log",
    COMANDE_RESET_DB: "1",
    COMANDE_SEED: "0",
    COMANDE_ORDER_COOLDOWN_SECONDS: "0",
    ...opts,
  });
  config.rateLimitPerMinute = Number(opts.COMANDE_RATE_LIMIT ?? "1000");
  config.orderCooldownSeconds = Number(opts.COMANDE_ORDER_COOLDOWN_SECONDS ?? "0");
  config.resetDb = true;
  config.seed = false;
  config.dbPath = dbPath;
  const app = await buildApp(config);
  return { app, config, dir };
}

async function register(app: FastifyInstance, name: string, email: string, slug: string) {
  const reg = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    payload: { name, email, password: "segredo123", establishmentName: name, city: "SP" },
  });
  expect(reg.statusCode).toBe(201);
  const cookie = cookieHeader(reg.headers["set-cookie"]);
  await app.inject({
    method: "PATCH",
    url: "/api/establishment",
    headers: { cookie },
    payload: {
      name,
      slug,
      city: "SP",
      whatsapp: null,
      isOpen: true,
      serviceFeePercent: 0,
      kdsAttentionMin: 10,
      kdsLateMin: 20,
    },
  });
  return { cookie };
}

async function waitForMessage(
  ws: WebSocket,
  predicate: (data: Record<string, unknown>) => boolean,
  timeoutMs = 4000,
): Promise<Record<string, unknown>> {
  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("timeout esperando mensagem WS"));
    }, timeoutMs);
    function onMessage(raw: WebSocket.RawData) {
      const data = JSON.parse(String(raw)) as Record<string, unknown>;
      if (predicate(data)) {
        cleanup();
        resolve(data);
      }
    }
    function onError(err: Error) {
      cleanup();
      reject(err);
    }
    function cleanup() {
      clearTimeout(timer);
      ws.off("message", onMessage);
      ws.off("error", onError);
    }
    ws.on("message", onMessage);
    ws.on("error", onError);
  });
}

describe("websocket e upload", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp();
  });
  afterEach(async () => {
    try {
      await ctx.app.close();
    } catch {
      /* ignore */
    }
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("envia pedido pelo cliente, cozinha recebe ao vivo e cliente recebe mudança de status; outro estabelecimento não recebe", async () => {
    const a = await register(ctx.app, "Casa A", "a@ws.com", "casa-a");
    const b = await register(ctx.app, "Casa B", "b@ws.com", "casa-b");

    const cat = await ctx.app.inject({
      method: "POST",
      url: "/api/categories",
      headers: { cookie: a.cookie },
      payload: { name: "Lanches" },
    });
    const item = await ctx.app.inject({
      method: "POST",
      url: `/api/categories/${cat.json().category.id}/items`,
      headers: { cookie: a.cookie },
      payload: {
        categoryId: cat.json().category.id,
        name: "X",
        description: "",
        priceCents: 1000,
        tags: [],
        available: true,
      },
    });
    await ctx.app.inject({
      method: "POST",
      url: "/api/tables",
      headers: { cookie: a.cookie },
      payload: { name: "Mesa 01" },
    });
    const tables = await ctx.app.inject({
      method: "GET",
      url: "/api/tables",
      headers: { cookie: a.cookie },
    });
    const code = (tables.json().tables as Array<{ code: string }>)[0]!.code;
    const itemId = item.json().item.id as number;

    await ctx.app.listen({ port: 0, host: "127.0.0.1" });
    const port = (ctx.app.server.address() as { port: number }).port;
    const base = `ws://127.0.0.1:${port}`;

    const wsA = new WebSocket(`${base}/ws/painel`, { headers: { cookie: a.cookie } });
    const wsB = new WebSocket(`${base}/ws/painel`, { headers: { cookie: b.cookie } });

    await waitForMessage(wsA, (d) => d.type === "conectado");
    await waitForMessage(wsB, (d) => d.type === "conectado");

    const orderRes = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-a/m/${code}/orders`,
      payload: { items: [{ menuItemId: itemId, quantity: 1, selectedOptionIds: [] }] },
    });
    expect(orderRes.statusCode).toBe(201);
    const order = orderRes.json().order;

    const msgA = await waitForMessage(wsA, (d) => d.type === "pedido.criado");
    expect((msgA.order as { id: number }).id).toBe(order.id);

    let bReceived: unknown = null;
    wsB.on("message", (raw) => {
      bReceived = JSON.parse(String(raw));
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(bReceived).toBeNull();

    const wsClient = new WebSocket(`${base}/ws/pedido/${encodeURIComponent(order.publicToken)}`);
    await waitForMessage(wsClient, (d) => d.type === "conectado");

    const patch = await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${order.id}/status`,
      headers: { cookie: a.cookie },
      payload: { status: "preparando" },
    });
    expect(patch.statusCode).toBe(200);

    const clientMsg = await waitForMessage(
      wsClient,
      (d) =>
        d.type === "pedido.atualizado" &&
        (d.order as { status?: string } | undefined)?.status === "preparando",
    );
    expect((clientMsg.order as { status: string }).status).toBe("preparando");

    wsA.close();
    wsB.close();
    wsClient.close();
  }, 15000);

  it("valida upload de foto por assinatura e tamanho e aceita imagem válida", async () => {
    const a = await register(ctx.app, "Casa Up", "up@ws.com", "casa-up");
    const cat = await ctx.app.inject({
      method: "POST",
      url: "/api/categories",
      headers: { cookie: a.cookie },
      payload: { name: "Lanches" },
    });
    const item = await ctx.app.inject({
      method: "POST",
      url: `/api/categories/${cat.json().category.id}/items`,
      headers: { cookie: a.cookie },
      payload: {
        categoryId: cat.json().category.id,
        name: "X",
        description: "",
        priceCents: 1000,
        tags: [],
        available: true,
      },
    });
    const itemId = item.json().item.id as number;

    await ctx.app.listen({ port: 0, host: "127.0.0.1" });
    const port = (ctx.app.server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}`;

    // arquivo inválido (assinatura não bate)
    const badForm = new FormData();
    badForm.append("file", new Blob(["not an image at all"], { type: "image/png" }), "fake.png");
    const bad = await fetch(`${base}/api/items/${itemId}/photo`, {
      method: "POST",
      headers: { cookie: a.cookie },
      body: badForm,
    });
    expect(bad.status).toBe(400);
    const badBody = (await bad.json()) as { message: string };
    expect(badBody.message).toMatch(/Formato inválido/);

    // PNG válido pequeno
    const png = await sharp({
      create: { width: 100, height: 80, channels: 3, background: { r: 200, g: 100, b: 50 } },
    })
      .png()
      .toBuffer();
    const okForm = new FormData();
    okForm.append("file", new Blob([png], { type: "image/png" }), "foto.png");
    const ok = await fetch(`${base}/api/items/${itemId}/photo`, {
      method: "POST",
      headers: { cookie: a.cookie },
      body: okForm,
    });
    expect(ok.status).toBe(200);
    const okBody = (await ok.json()) as { photoUrl: string };
    expect(okBody.photoUrl).toMatch(/^\/uploads\//);

    // muito grande (>1MB) - cria buffer grande inválido de tamanho
    const big = Buffer.alloc(1024 * 1024 + 10, 0xff);
    const bigForm = new FormData();
    bigForm.append("file", new Blob([big], { type: "image/jpeg" }), "big.jpg");
    const bigRes = await fetch(`${base}/api/items/${itemId}/photo`, {
      method: "POST",
      headers: { cookie: a.cookie },
      body: bigForm,
    });
    expect(bigRes.status).toBe(400);
  }, 15000);
});
