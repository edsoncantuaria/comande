import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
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
    COMANDE_ORDER_COOLDOWN_SECONDS: "20",
    ...opts,
  });
  // force
  config.rateLimitPerMinute = Number(opts.COMANDE_RATE_LIMIT ?? "1000");
  config.orderCooldownSeconds = Number(opts.COMANDE_ORDER_COOLDOWN_SECONDS ?? "20");
  config.resetDb = true;
  config.seed = false;
  config.dbPath = dbPath;
  const app = await buildApp(config);
  return { app, config, dir };
}

async function registerAndLogin(
  app: FastifyInstance,
  data: { name: string; email: string; password: string; establishmentName: string; slug?: string },
) {
  const reg = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    payload: {
      name: data.name,
      email: data.email,
      password: data.password,
      establishmentName: data.establishmentName,
      city: "São Paulo",
    },
  });
  expect(reg.statusCode).toBe(201);
  const cookie = cookieHeader(reg.headers["set-cookie"]);
  // set slug if provided
  if (data.slug) {
    await app.inject({
      method: "PATCH",
      url: "/api/establishment",
      headers: { cookie },
      payload: {
        name: data.establishmentName,
        slug: data.slug,
        city: "São Paulo",
        whatsapp: null,
        isOpen: true,
        serviceFeePercent: 0,
        kdsAttentionMin: 10,
        kdsLateMin: 20,
      },
    });
  }
  return { cookie, user: reg.json().user as { id: number; email: string } };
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
      name: "Pão com picanha",
      description: "bom",
      priceCents: 2890,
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
  const opt1 = await app.inject({
    method: "POST",
    url: `/api/option-groups/${groupId}/options`,
    headers: { cookie },
    payload: { name: "Francês", priceCents: 0 },
  });
  const opt2 = await app.inject({
    method: "POST",
    url: `/api/option-groups/${groupId}/options`,
    headers: { cookie },
    payload: { name: "Pão de leite", priceCents: 200 },
  });
  const table = await app.inject({
    method: "POST",
    url: "/api/tables",
    headers: { cookie },
    payload: { name: "Mesa 01" },
  });
  const tableId = table.json().table.id as number;
  const tables = await app.inject({ method: "GET", url: "/api/tables", headers: { cookie } });
  const tableRow = (tables.json().tables as Array<{ id: number; code: string }>).find(
    (t) => t.id === tableId,
  )!;
  return {
    categoryId,
    itemId,
    groupId,
    optionIds: [opt1.json().option.id as number, opt2.json().option.id as number],
    tableId,
    tableCode: tableRow.code,
  };
}

describe("integração API", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp();
  });
  afterEach(async () => {
    await ctx.app.close();
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("recuperação de senha real: solicita, lê token do log e redefine", async () => {
    await registerAndLogin(ctx.app, {
      name: "Ana",
      email: "ana@casa.com",
      password: "segredo123",
      establishmentName: "Casa Ana",
      slug: "casa-ana",
    });
    const forgot = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/forgot-password",
      payload: { email: "ana@casa.com" },
    });
    expect(forgot.statusCode).toBe(200);

    const sent = ctx.app.deps.mailer.sent();
    expect(sent.length).toBe(1);
    expect(sent[0]!.to).toBe("ana@casa.com");
    const match = sent[0]!.text.match(/token=([A-Za-z0-9_-]+)/);
    expect(match).toBeTruthy();
    const token = decodeURIComponent(match![1]!);

    const reset = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      payload: { token, password: "nova-senha-123" },
    });
    expect(reset.statusCode).toBe(200);

    const badLogin = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "ana@casa.com", password: "segredo123" },
    });
    expect(badLogin.statusCode).toBe(401);

    const goodLogin = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "ana@casa.com", password: "nova-senha-123" },
    });
    expect(goodLogin.statusCode).toBe(200);

    // token não pode ser reutilizado
    const reuse = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      payload: { token, password: "outra-senha-123" },
    });
    expect(reuse.statusCode).toBe(400);
  });

  it("bloqueia IDOR entre estabelecimentos", async () => {
    const a = await registerAndLogin(ctx.app, {
      name: "Ana",
      email: "a@a.com",
      password: "segredo123",
      establishmentName: "Casa A",
      slug: "casa-a",
    });
    const b = await registerAndLogin(ctx.app, {
      name: "Beto",
      email: "b@b.com",
      password: "segredo123",
      establishmentName: "Casa B",
      slug: "casa-b",
    });
    const menuA = await setupMenu(ctx.app, a.cookie);

    // B não pode editar item de A
    const patch = await ctx.app.inject({
      method: "PATCH",
      url: `/api/items/${menuA.itemId}`,
      headers: { cookie: b.cookie },
      payload: { name: "Hackeado" },
    });
    expect(patch.statusCode).toBe(404);

    // B não pode apagar mesa de A
    const del = await ctx.app.inject({
      method: "DELETE",
      url: `/api/tables/${menuA.tableId}`,
      headers: { cookie: b.cookie },
    });
    expect(del.statusCode).toBe(404);

    // B não pode ver QR de A
    const qr = await ctx.app.inject({
      method: "GET",
      url: `/api/tables/${menuA.tableId}/qr.svg`,
      headers: { cookie: b.cookie },
    });
    expect(qr.statusCode).toBe(404);

    // B não pode mudar pedido de A
    // cria pedido em A
    const order = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-a/m/${menuA.tableCode}/orders`,
      payload: {
        customerName: "Cliente",
        note: "",
        items: [
          {
            menuItemId: menuA.itemId,
            quantity: 1,
            note: "",
            selectedOptionIds: [menuA.optionIds[0]],
          },
        ],
      },
    });
    expect(order.statusCode).toBe(201);
    const orderId = order.json().order.id;
    const status = await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${orderId}/status`,
      headers: { cookie: b.cookie },
      payload: { status: "preparando" },
    });
    expect(status.statusCode).toBe(404);
  });

  it("recusa pedido quando casa fechada e quando item indisponível", async () => {
    const a = await registerAndLogin(ctx.app, {
      name: "Ana",
      email: "a2@a.com",
      password: "segredo123",
      establishmentName: "Casa A2",
      slug: "casa-a2",
    });
    const menu = await setupMenu(ctx.app, a.cookie);

    // item indisponível
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/items/${menu.itemId}`,
      headers: { cookie: a.cookie },
      payload: { available: false },
    });
    const unavail = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-a2/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
      },
    });
    expect(unavail.statusCode).toBe(400);
    expect(unavail.json().message).toMatch(/não está disponível/);

    // reativa item e fecha casa
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/items/${menu.itemId}`,
      headers: { cookie: a.cookie },
      payload: { available: true },
    });
    await ctx.app.inject({
      method: "PATCH",
      url: "/api/establishment",
      headers: { cookie: a.cookie },
      payload: {
        name: "Casa A2",
        slug: "casa-a2",
        city: "São Paulo",
        whatsapp: null,
        isOpen: false,
        serviceFeePercent: 0,
        kdsAttentionMin: 10,
        kdsLateMin: 20,
      },
    });
    const closed = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-a2/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
      },
    });
    expect(closed.statusCode).toBe(400);
    expect(closed.json().message).toMatch(/fechada/);
  });

  it("aplica cooldown por mesa (anti-abuso)", async () => {
    const a = await registerAndLogin(ctx.app, {
      name: "Ana",
      email: "a3@a.com",
      password: "segredo123",
      establishmentName: "Casa A3",
      slug: "casa-a3",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const payload = {
      items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
    };
    const first = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-a3/m/${menu.tableCode}/orders`,
      payload,
    });
    expect(first.statusCode).toBe(201);
    const second = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-a3/m/${menu.tableCode}/orders`,
      payload,
    });
    expect(second.statusCode).toBe(429);
    expect(second.json().message).toMatch(/Aguarde/);
  });

  it("calcula total no servidor e gera número diário", async () => {
    const a = await registerAndLogin(ctx.app, {
      name: "Ana",
      email: "a4@a.com",
      password: "segredo123",
      establishmentName: "Casa A4",
      slug: "casa-a4",
    });
    const menu = await setupMenu(ctx.app, a.cookie);

    // cria segundo item sem opção obrigatória
    const cat = await ctx.app.inject({
      method: "POST",
      url: "/api/categories",
      headers: { cookie: a.cookie },
      payload: { name: "Bebidas" },
    });
    const juice = await ctx.app.inject({
      method: "POST",
      url: `/api/categories/${cat.json().category.id}/items`,
      headers: { cookie: a.cookie },
      payload: {
        categoryId: cat.json().category.id,
        name: "Suco",
        description: "",
        priceCents: 900,
        tags: [],
        available: true,
      },
    });
    const juiceId = juice.json().item.id as number;

    // tenta adulterar preço (cliente não manda preço) - total deve vir do servidor
    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-a4/m/${menu.tableCode}/orders`,
      payload: {
        customerName: "João",
        items: [
          {
            menuItemId: menu.itemId,
            quantity: 2,
            selectedOptionIds: [menu.optionIds[1]],
            note: "sem cebola",
          }, // pão de leite +200
          { menuItemId: juiceId, quantity: 1, selectedOptionIds: [] },
        ],
      },
    });
    expect(res.statusCode).toBe(201);
    const order = res.json().order;
    expect(order.totalCents).toBe((2890 + 200) * 2 + 900);
    expect(order.dailyNumber).toBe(1);
    expect(order.items[0].options[0].optionName).toBe("Pão de leite");

    // segundo pedido (outra mesa para evitar cooldown)
    const table2 = await ctx.app.inject({
      method: "POST",
      url: "/api/tables",
      headers: { cookie: a.cookie },
      payload: { name: "Mesa 02" },
    });
    const tables = await ctx.app.inject({
      method: "GET",
      url: "/api/tables",
      headers: { cookie: a.cookie },
    });
    const t2 = (tables.json().tables as Array<{ id: number; code: string }>).find(
      (t) => t.id === table2.json().table.id,
    )!;
    const res2 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-a4/m/${t2.code}/orders`,
      payload: { items: [{ menuItemId: juiceId, quantity: 1, selectedOptionIds: [] }] },
    });
    expect(res2.statusCode).toBe(201);
    expect(res2.json().order.dailyNumber).toBe(2);
  });
});
