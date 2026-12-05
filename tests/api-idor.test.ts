import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import sharp from "sharp";
import { buildApp } from "../src/server/app.js";
import { loadConfig } from "../src/server/config.js";
import type { FastifyInstance } from "fastify";

function cookieHeader(setCookie: string | string[] | undefined): string {
  if (!setCookie) return "";
  const arr = Array.isArray(setCookie) ? setCookie : [setCookie];
  return arr.map((c) => c.split(";")[0]).join("; ");
}

async function makeApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comande-test-"));
  const dbPath = path.join(dir, "test.sqlite");
  const config = loadConfig({
    NODE_ENV: "test",
    PORT: "0",
    COMANDE_DB_PATH: dbPath,
    COMANDE_BASE_URL: "http://127.0.0.1:3000",
    COMANDE_RATE_LIMIT: "1000",
    COMANDE_SESSION_SECRET: "test-secret-idor",
    COMANDE_MAIL_MODE: "log",
    COMANDE_RESET_DB: "1",
    COMANDE_SEED: "0",
    COMANDE_ORDER_COOLDOWN_SECONDS: "0",
  });
  config.rateLimitPerMinute = 1000;
  config.orderCooldownSeconds = 0;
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
      city: "São Paulo",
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
      city: "São Paulo",
      whatsapp: null,
      isOpen: true,
      serviceFeePercent: 0,
      kdsAttentionMin: 10,
      kdsLateMin: 20,
    },
  });
  return { cookie };
}

async function setupFull(app: FastifyInstance, cookie: string) {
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
      name: "Item A",
      description: "",
      priceCents: 1000,
      tags: [],
      available: true,
    },
  });
  const itemId = item.json().item.id as number;
  const group = await app.inject({
    method: "POST",
    url: `/api/items/${itemId}/option-groups`,
    headers: { cookie },
    payload: { name: "Molho", kind: "unica", minChoices: 1, maxChoices: 1 },
  });
  const groupId = group.json().optionGroup.id as number;
  const opt = await app.inject({
    method: "POST",
    url: `/api/option-groups/${groupId}/options`,
    headers: { cookie },
    payload: { name: "Normal", priceCents: 0 },
  });
  const optionId = opt.json().option.id as number;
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
  // cria pedido
  const orderRes = await app.inject({
    method: "POST",
    url: `/api/public/c/${encodeURIComponent((await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } })).json().establishment.slug)}/m/${tableCode}/orders`,
    payload: { items: [{ menuItemId: itemId, quantity: 1, selectedOptionIds: [optionId] }] },
  });
  const orderId = orderRes.json().order.id as number;
  return { categoryId, itemId, groupId, optionId, tableId, tableCode, orderId };
}

describe("IDOR: usuário B não acessa recursos de A", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp();
  });
  afterEach(async () => {
    await ctx.app.close();
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("bloqueia leitura/edição de categoria de outro estabelecimento", async () => {
    const a = await register(ctx.app, { name: "Casa A", email: "a@idor.com", slug: "idor-a" });
    const b = await register(ctx.app, { name: "Casa B", email: "b@idor.com", slug: "idor-b" });
    const fa = await setupFull(ctx.app, a.cookie);

    expect(
      (
        await ctx.app.inject({
          method: "PATCH",
          url: `/api/categories/${fa.categoryId}`,
          headers: { cookie: b.cookie },
          payload: { name: "Hack" },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/categories/${fa.categoryId}`,
          headers: { cookie: b.cookie },
        })
      ).statusCode,
    ).toBe(404);
    // reordenar categorias de A com cookie de B não deve afetar A
    const before = await ctx.app.inject({
      method: "GET",
      url: "/api/menu",
      headers: { cookie: a.cookie },
    });
    await ctx.app.inject({
      method: "POST",
      url: "/api/categories/reorder",
      headers: { cookie: b.cookie },
      payload: { orderedIds: [fa.categoryId] },
    });
    const after = await ctx.app.inject({
      method: "GET",
      url: "/api/menu",
      headers: { cookie: a.cookie },
    });
    expect(after.json().categories[0].name).toBe(before.json().categories[0].name);
  });

  it("bloqueia leitura/edição/exclusão de item e foto de outro estabelecimento", async () => {
    const a = await register(ctx.app, { name: "Casa A", email: "a2@idor.com", slug: "idor-a2" });
    const b = await register(ctx.app, { name: "Casa B", email: "b2@idor.com", slug: "idor-b2" });
    const fa = await setupFull(ctx.app, a.cookie);

    expect(
      (
        await ctx.app.inject({
          method: "PATCH",
          url: `/api/items/${fa.itemId}`,
          headers: { cookie: b.cookie },
          payload: { name: "Hack" },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/items/${fa.itemId}`,
          headers: { cookie: b.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "POST",
          url: `/api/categories/${fa.categoryId}/items/reorder`,
          headers: { cookie: b.cookie },
          payload: { orderedIds: [fa.itemId] },
        })
      ).statusCode,
    ).toBe(404);

    // upload de foto no item de A
    await ctx.app.listen({ port: 0, host: "127.0.0.1" });
    const port = (ctx.app.server.address() as { port: number }).port;
    const png = await sharp({
      create: { width: 20, height: 20, channels: 3, background: { r: 1, g: 2, b: 3 } },
    })
      .png()
      .toBuffer();
    const form = new FormData();
    form.append("file", new Blob([png], { type: "image/png" }), "foto.png");
    const up = await fetch(`http://127.0.0.1:${port}/api/items/${fa.itemId}/photo`, {
      method: "POST",
      headers: { cookie: b.cookie },
      body: form,
    });
    expect(up.status).toBe(404);

    const delPhoto = await ctx.app.inject({
      method: "DELETE",
      url: `/api/items/${fa.itemId}/photo`,
      headers: { cookie: b.cookie },
    });
    expect(delPhoto.statusCode).toBe(404);
  });

  it("bloqueia CRUD de grupo/opção de outro estabelecimento", async () => {
    const a = await register(ctx.app, { name: "Casa A", email: "a3@idor.com", slug: "idor-a3" });
    const b = await register(ctx.app, { name: "Casa B", email: "b3@idor.com", slug: "idor-b3" });
    const fa = await setupFull(ctx.app, a.cookie);

    expect(
      (
        await ctx.app.inject({
          method: "POST",
          url: `/api/items/${fa.itemId}/option-groups`,
          headers: { cookie: b.cookie },
          payload: { name: "X", kind: "unica", minChoices: 1, maxChoices: 1 },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "PATCH",
          url: `/api/option-groups/${fa.groupId}`,
          headers: { cookie: b.cookie },
          payload: { name: "X", kind: "unica", minChoices: 1, maxChoices: 1 },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/option-groups/${fa.groupId}`,
          headers: { cookie: b.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "POST",
          url: `/api/option-groups/${fa.groupId}/options`,
          headers: { cookie: b.cookie },
          payload: { name: "X", priceCents: 0 },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "PATCH",
          url: `/api/options/${fa.optionId}`,
          headers: { cookie: b.cookie },
          payload: { name: "X", priceCents: 0 },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/options/${fa.optionId}`,
          headers: { cookie: b.cookie },
        })
      ).statusCode,
    ).toBe(404);
  });

  it("bloqueia acesso a mesa, QR e ações de mesa de outro estabelecimento", async () => {
    const a = await register(ctx.app, { name: "Casa A", email: "a4@idor.com", slug: "idor-a4" });
    const b = await register(ctx.app, { name: "Casa B", email: "b4@idor.com", slug: "idor-b4" });
    const fa = await setupFull(ctx.app, a.cookie);

    expect(
      (
        await ctx.app.inject({
          method: "PATCH",
          url: `/api/tables/${fa.tableId}`,
          headers: { cookie: b.cookie },
          payload: { name: "Hack" },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/tables/${fa.tableId}`,
          headers: { cookie: b.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "POST",
          url: `/api/tables/${fa.tableId}/regenerate-code`,
          headers: { cookie: b.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "GET",
          url: `/api/tables/${fa.tableId}/qr.svg`,
          headers: { cookie: b.cookie },
        })
      ).statusCode,
    ).toBe(404);

    // mesa de A continua intacta
    const tablesA = await ctx.app.inject({
      method: "GET",
      url: "/api/tables",
      headers: { cookie: a.cookie },
    });
    expect(tablesA.json().tables.some((t: { id: number }) => t.id === fa.tableId)).toBe(true);
  });

  it("bloqueia leitura e mudança de pedido de outro estabelecimento", async () => {
    const a = await register(ctx.app, { name: "Casa A", email: "a5@idor.com", slug: "idor-a5" });
    const b = await register(ctx.app, { name: "Casa B", email: "b5@idor.com", slug: "idor-b5" });
    const fa = await setupFull(ctx.app, a.cookie);

    expect(
      (
        await ctx.app.inject({
          method: "GET",
          url: `/api/orders/${fa.orderId}`,
          headers: { cookie: b.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await ctx.app.inject({
          method: "PATCH",
          url: `/api/orders/${fa.orderId}/status`,
          headers: { cookie: b.cookie },
          payload: { status: "preparando" },
        })
      ).statusCode,
    ).toBe(404);

    // lista de B não contém pedido de A
    const listB = await ctx.app.inject({
      method: "GET",
      url: "/api/orders",
      headers: { cookie: b.cookie },
    });
    expect(listB.json().orders).toEqual([]);
  });

  it("bloqueia relatório e CSV de outro estabelecimento (escopo por sessão)", async () => {
    const a = await register(ctx.app, { name: "Casa A", email: "a6@idor.com", slug: "idor-a6" });
    const b = await register(ctx.app, { name: "Casa B", email: "b6@idor.com", slug: "idor-b6" });
    await setupFull(ctx.app, a.cookie);

    const today = new Date().toISOString().slice(0, 10);
    const repA = await ctx.app.inject({
      method: "GET",
      url: `/api/reports/summary?from=${today}&to=${today}`,
      headers: { cookie: a.cookie },
    });
    const repB = await ctx.app.inject({
      method: "GET",
      url: `/api/reports/summary?from=${today}&to=${today}`,
      headers: { cookie: b.cookie },
    });
    expect(repA.json().totalOrders).toBe(1);
    expect(repB.json().totalOrders).toBe(0);

    const csvA = await ctx.app.inject({
      method: "GET",
      url: `/api/reports/export.csv?from=${today}&to=${today}`,
      headers: { cookie: a.cookie },
    });
    const csvB = await ctx.app.inject({
      method: "GET",
      url: `/api/reports/export.csv?from=${today}&to=${today}`,
      headers: { cookie: b.cookie },
    });
    const linhasA = csvA.payload.slice(1).trim().split("\n");
    const linhasB = csvB.payload.slice(1).trim().split("\n");
    expect(linhasA.length).toBe(2); // header + 1 pedido
    expect(linhasB.length).toBe(1); // só header
    expect(csvB.payload).not.toContain(";1000;"); // não vaza total do pedido de A
  });
});
