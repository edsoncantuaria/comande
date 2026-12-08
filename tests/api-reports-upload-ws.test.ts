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
    COMANDE_SESSION_SECRET: "test-secret-ruw",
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

async function register(app: FastifyInstance, data: { name: string; email: string; slug: string }) {
  const reg = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    payload: {
      name: data.name,
      email: data.email,
      password: "segredo123",
      establishmentName: data.name,
      city: "SP",
    },
  });
  expect(reg.statusCode).toBe(201);
  const cookie = cookieHeader(reg.headers["set-cookie"]);
  await app.inject({
    method: "PATCH",
    url: "/api/establishment",
    headers: { cookie },
    payload: {
      name: data.name,
      slug: data.slug,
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

async function setupMenu(app: FastifyInstance, cookie: string) {
  const cat = await app.inject({
    method: "POST",
    url: "/api/categories",
    headers: { cookie },
    payload: { name: "Lanches" },
  });
  const categoryId = cat.json().category.id as number;
  const item = await app.inject({
    method: "POST",
    url: `/api/categories/${categoryId}/items`,
    headers: { cookie },
    payload: {
      categoryId,
      name: "X-Tudo",
      description: "",
      priceCents: 2500,
      tags: [],
      available: true,
    },
  });
  const itemId = item.json().item.id as number;
  const group = await app.inject({
    method: "POST",
    url: `/api/items/${itemId}/option-groups`,
    headers: { cookie },
    payload: { name: "Pão", kind: "unica", minChoices: 1, maxChoices: 1 },
  });
  const groupId = group.json().optionGroup.id as number;
  const opt = await app.inject({
    method: "POST",
    url: `/api/option-groups/${groupId}/options`,
    headers: { cookie },
    payload: { name: "Francês", priceCents: 0 },
  });
  const table = await app.inject({
    method: "POST",
    url: "/api/tables",
    headers: { cookie },
    payload: { name: "Mesa 01" },
  });
  const tableId = table.json().table.id as number;
  const tables = await app.inject({ method: "GET", url: "/api/tables", headers: { cookie } });
  const tableCode = (tables.json().tables as Array<{ id: number; code: string }>).find(
    (t) => t.id === tableId,
  )!.code;
  return { categoryId, itemId, optionId: opt.json().option.id as number, tableId, tableCode };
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

describe("relatório e CSV", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp();
  });
  afterEach(async () => {
    vi.useRealTimers();
    await ctx.app.close();
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("calcula totais, ticket médio, itens mais vendidos e tempo médio até pronto (números conferidos à mão)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-05-10T12:00:00-03:00"));
    const a = await register(ctx.app, { name: "Casa R", email: "r@r.com", slug: "casa-r" });
    const menu = await setupMenu(ctx.app, a.cookie);

    // cria item barato para mix
    const cat2 = await ctx.app.inject({
      method: "POST",
      url: "/api/categories",
      headers: { cookie: a.cookie },
      payload: { name: "Bebidas" },
    });
    const juice = await ctx.app.inject({
      method: "POST",
      url: `/api/categories/${cat2.json().category.id}/items`,
      headers: { cookie: a.cookie },
      payload: {
        categoryId: cat2.json().category.id,
        name: "Suco",
        description: "",
        priceCents: 900,
        tags: [],
        available: true,
      },
    });
    const juiceId = juice.json().item.id as number;

    // Pedido 1: X-Tudo 2500 x2 = 5000
    const o1 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-r/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 2, selectedOptionIds: [menu.optionId] }],
      },
    });
    expect(o1.statusCode).toBe(201);
    // Pedido 2: Suco 900 x1 = 900
    const o2 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-r/m/${menu.tableCode}/orders`,
      payload: { items: [{ menuItemId: juiceId, quantity: 1, selectedOptionIds: [] }] },
    });
    // Pedido 3: X-Tudo 2500 x1 = 2500 (vai ser cancelado)
    const o3 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-r/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionId] }],
      },
    });

    const id1 = o1.json().order.id as number;
    const id2 = o2.json().order.id as number;
    const id3 = o3.json().order.id as number;

    // marca tempos determinísticos: o1 pronto em 10 min, o2 pronto em 20 min
    ctx.app.deps.db
      .prepare(
        "UPDATE orders SET created_at = ?, preparing_at = ?, ready_at = ?, status = 'pronto' WHERE id = ?",
      )
      .run("2026-05-10T12:00:00.000Z", "2026-05-10T12:05:00.000Z", "2026-05-10T12:10:00.000Z", id1);
    ctx.app.deps.db
      .prepare(
        "UPDATE orders SET created_at = ?, preparing_at = ?, ready_at = ?, status = 'pronto' WHERE id = ?",
      )
      .run("2026-05-10T12:00:00.000Z", "2026-05-10T12:10:00.000Z", "2026-05-10T12:20:00.000Z", id2);
    ctx.app.deps.db
      .prepare(
        "UPDATE orders SET status = 'cancelado', cancel_reason = 'teste', canceled_at = ? WHERE id = ?",
      )
      .run("2026-05-10T12:05:00.000Z", id3);

    const rep = await ctx.app.inject({
      method: "GET",
      url: "/api/reports/summary?from=2026-05-10&to=2026-05-10",
      headers: { cookie: a.cookie },
    });
    expect(rep.statusCode).toBe(200);
    const body = rep.json();
    // válidos: o1 (5000) + o2 (900) = 5900, 2 pedidos; cancelado excluído
    expect(body.totalOrders).toBe(2);
    expect(body.revenueCents).toBe(5900);
    expect(body.avgTicketCents).toBe(2950); // 5900/2
    expect(body.avgReadyMinutes).toBe(15); // (10 + 20) / 2
    expect(body.statusCounts.cancelado).toBe(1);
    expect(body.statusCounts.pronto).toBe(2);
    // top items: X-Tudo qty 2 (pedido 1) — pedido 3 cancelado não conta
    expect(body.topItems[0].name).toBe("X-Tudo");
    expect(body.topItems[0].quantity).toBe(2);
    expect(body.topItems[0].totalCents).toBe(5000);
    expect(body.topItems[1].name).toBe("Suco");
    expect(body.topItems[1].quantity).toBe(1);
    vi.useRealTimers();
  });

  it("exporta CSV com BOM, ponto e vírgula, escape de aspas/quebras e valor em reais", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-05-10T12:00:00-03:00"));
    const a = await register(ctx.app, { name: "Casa CSV", email: "csv@r.com", slug: "casa-csv" });
    const menu = await setupMenu(ctx.app, a.cookie);
    // item com nome que força escape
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
        name: 'Pão "especial"; duplo',
        description: "",
        priceCents: 1234,
        tags: [],
        available: true,
      },
    });
    const itemId = item.json().item.id as number;
    const r = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-csv/m/${menu.tableCode}/orders`,
      payload: {
        customerName: 'Maria "Ana";\nlinha2',
        note: "ok",
        items: [{ menuItemId: itemId, quantity: 1, selectedOptionIds: [] }],
      },
    });
    expect(r.statusCode).toBe(201);

    const csv = await ctx.app.inject({
      method: "GET",
      url: "/api/reports/export.csv?from=2026-05-10&to=2026-05-10",
      headers: { cookie: a.cookie },
    });
    expect(csv.statusCode).toBe(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.headers["content-type"]).toContain("charset=utf-8");
    const body = csv.payload;
    expect(body.charCodeAt(0)).toBe(0xfeff); // BOM
    const lines = body.slice(1).split("\n");
    expect(lines[0]).toBe(
      "numero;data;criado_em;status;origem;mesa;cliente;total_centavos;total_reais;pago_centavos;resto_centavos;motivo_cancelamento",
    );
    // tem linha do pedido com valor em centavos e reais (vírgula decimal)
    expect(body).toContain(";1234;12,34;");
    // escape de aspas, ponto e vírgula e quebra de linha no campo cliente
    expect(body).toContain('"Maria ""Ana"";\nlinha2"');
    // estrutura: header + 1 registro (com quebra de linha embutida no campo citado) + quebra final
    const allLines = body.slice(1).split("\n");
    expect(allLines[0]).toBe(
      "numero;data;criado_em;status;origem;mesa;cliente;total_centavos;total_reais;pago_centavos;resto_centavos;motivo_cancelamento",
    );
    expect(allLines[allLines.length - 1]).toBe(""); // termina com \n
    vi.useRealTimers();
  });
});

describe("upload de foto", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp();
  });
  afterEach(async () => {
    try {
      await ctx.app.close();
    } catch {
      /* */
    }
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("rejeita arquivo com extensão de imagem mas conteúdo falso", async () => {
    const a = await register(ctx.app, { name: "Casa U", email: "u@u.com", slug: "casa-u" });
    const menu = await setupMenu(ctx.app, a.cookie);
    await ctx.app.listen({ port: 0, host: "127.0.0.1" });
    const port = (ctx.app.server.address() as { port: number }).port;
    const form = new FormData();
    form.append(
      "file",
      new Blob(["isso nao e uma imagem de verdade"], { type: "image/png" }),
      "foto.png",
    );
    const res = await fetch(`http://127.0.0.1:${port}/api/items/${menu.itemId}/photo`, {
      method: "POST",
      headers: { cookie: a.cookie },
      body: form,
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { message: string };
    expect(body.message).toMatch(/Formato inválido/);
  });

  it("rejeita arquivo acima de 1 MB", async () => {
    const a = await register(ctx.app, { name: "Casa U2", email: "u2@u.com", slug: "casa-u2" });
    const menu = await setupMenu(ctx.app, a.cookie);
    await ctx.app.listen({ port: 0, host: "127.0.0.1" });
    const port = (ctx.app.server.address() as { port: number }).port;
    const big = Buffer.alloc(1024 * 1024 + 50, 0x41);
    const form = new FormData();
    form.append("file", new Blob([big], { type: "image/jpeg" }), "grande.jpg");
    const res = await fetch(`http://127.0.0.1:${port}/api/items/${menu.itemId}/photo`, {
      method: "POST",
      headers: { cookie: a.cookie },
      body: form,
    });
    expect(res.status).toBe(400);
  });

  it("rejeita tipo inválido (não-imagem real detectada)", async () => {
    const a = await register(ctx.app, { name: "Casa U3", email: "u3@u.com", slug: "casa-u3" });
    const menu = await setupMenu(ctx.app, a.cookie);
    await ctx.app.listen({ port: 0, host: "127.0.0.1" });
    const port = (ctx.app.server.address() as { port: number }).port;
    // GIF signature (não suportado)
    const gif = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0, 0]);
    const form = new FormData();
    form.append("file", new Blob([gif], { type: "image/gif" }), "anim.gif");
    const res = await fetch(`http://127.0.0.1:${port}/api/items/${menu.itemId}/photo`, {
      method: "POST",
      headers: { cookie: a.cookie },
      body: form,
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { message: string };
    expect(body.message).toMatch(/Formato inválido/);
  });
});

describe("WebSocket: isolamento e escopo", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp();
  });
  afterEach(async () => {
    try {
      await ctx.app.close();
    } catch {
      /* */
    }
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("painel de B não recebe eventos de A", async () => {
    const a = await register(ctx.app, { name: "Casa A", email: "wa@a.com", slug: "ws-a" });
    const b = await register(ctx.app, { name: "Casa B", email: "wb@b.com", slug: "ws-b" });
    const menuA = await setupMenu(ctx.app, a.cookie);

    await ctx.app.listen({ port: 0, host: "127.0.0.1" });
    const port = (ctx.app.server.address() as { port: number }).port;
    const base = `ws://127.0.0.1:${port}`;
    const wsA = new WebSocket(`${base}/ws/painel`, { headers: { cookie: a.cookie } });
    const wsB = new WebSocket(`${base}/ws/painel`, { headers: { cookie: b.cookie } });
    await waitForMessage(wsA, (d) => d.type === "conectado");
    await waitForMessage(wsB, (d) => d.type === "conectado");

    const bMsgs: unknown[] = [];
    wsB.on("message", (raw) => bMsgs.push(JSON.parse(String(raw))));

    await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/ws-a/m/${menuA.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menuA.itemId, quantity: 1, selectedOptionIds: [menuA.optionId] }],
      },
    });
    await waitForMessage(wsA, (d) => d.type === "pedido.criado");
    await new Promise((r) => setTimeout(r, 300));
    expect(
      bMsgs.filter((m) => {
        const msg = m as { type?: string };
        return msg.type === "pedido.criado" || msg.type === "pedido.atualizado";
      }),
    ).toHaveLength(0);
    wsA.close();
    wsB.close();
  });

  it("WebSocket do pedido só recebe o próprio pedido", async () => {
    const a = await register(ctx.app, { name: "Casa A", email: "wo@a.com", slug: "ws-o" });
    const menu = await setupMenu(ctx.app, a.cookie);
    // dois pedidos
    const r1 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/ws-o/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionId] }],
      },
    });
    const r2 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/ws-o/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionId] }],
      },
    });
    const o1 = r1.json().order;
    const o2 = r2.json().order;
    expect(o1.publicToken).not.toBe(o2.publicToken);

    await ctx.app.listen({ port: 0, host: "127.0.0.1" });
    const port = (ctx.app.server.address() as { port: number }).port;
    const base = `ws://127.0.0.1:${port}`;
    const ws1 = new WebSocket(`${base}/ws/pedido/${encodeURIComponent(o1.publicToken)}`);
    const ws2 = new WebSocket(`${base}/ws/pedido/${encodeURIComponent(o2.publicToken)}`);
    await waitForMessage(ws1, (d) => d.type === "conectado");
    await waitForMessage(ws2, (d) => d.type === "conectado");

    const seen1: Array<{ type?: string; order?: { id?: number } }> = [];
    const seen2: Array<{ type?: string; order?: { id?: number } }> = [];
    ws1.on("message", (raw) => seen1.push(JSON.parse(String(raw))));
    ws2.on("message", (raw) => seen2.push(JSON.parse(String(raw))));

    // atualiza pedido 1
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${o1.id}/status`,
      headers: { cookie: a.cookie },
      payload: { status: "preparando" },
    });
    await waitForMessage(ws1, (d) => d.type === "pedido.atualizado");
    await new Promise((r) => setTimeout(r, 300));

    expect(seen1.some((m) => m.type === "pedido.atualizado" && m.order?.id === o1.id)).toBe(true);
    expect(seen2.some((m) => m.type === "pedido.atualizado" && m.order?.id === o1.id)).toBe(false);
    // ws2 não recebeu nada sobre o1
    expect(seen2.filter((m) => m.type === "pedido.atualizado")).toHaveLength(0);

    ws1.close();
    ws2.close();
  });
});

describe("cabeçalhos de segurança", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp();
  });
  afterEach(async () => {
    await ctx.app.close();
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("responde com cabeçalhos de segurança básicos", async () => {
    const res = await ctx.app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(String(res.headers["content-security-policy"])).toContain("default-src 'self'");
    expect(String(res.headers["content-security-policy"])).toContain("frame-ancestors 'none'");
    expect(String(res.headers["content-security-policy"])).toContain("object-src 'none'");
    expect(res.headers["cross-origin-opener-policy"]).toBe("same-origin");
  });
});
