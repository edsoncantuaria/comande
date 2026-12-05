import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
    COMANDE_SESSION_SECRET: "test-secret-orders",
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

async function register(
  app: FastifyInstance,
  data: { name: string; email: string; password: string; establishmentName: string; slug: string },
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

describe("pedidos: cálculo, validação e regras de negócio", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp({ COMANDE_ORDER_COOLDOWN_SECONDS: "0" });
  });
  afterEach(async () => {
    await ctx.app.close();
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("calcula total no servidor com opções (única e múltipla) e o cliente não consegue adulterar preço", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "p@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-preco",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    // grupo múltipla
    const g2 = await ctx.app.inject({
      method: "POST",
      url: `/api/items/${menu.itemId}/option-groups`,
      headers: { cookie: a.cookie },
      payload: { name: "Adicionais", kind: "multipla", minChoices: 0, maxChoices: 2 },
    });
    const g2id = g2.json().optionGroup.id as number;
    const add1 = await ctx.app.inject({
      method: "POST",
      url: `/api/option-groups/${g2id}/options`,
      headers: { cookie: a.cookie },
      payload: { name: "Queijo", priceCents: 400 },
    });
    const add2 = await ctx.app.inject({
      method: "POST",
      url: `/api/option-groups/${g2id}/options`,
      headers: { cookie: a.cookie },
      payload: { name: "Bacon", priceCents: 500 },
    });

    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-preco/m/${menu.tableCode}/orders`,
      payload: {
        customerName: "João",
        items: [
          {
            menuItemId: menu.itemId,
            quantity: 2,
            selectedOptionIds: [menu.optionIds[1], add1.json().option.id, add2.json().option.id],
            // campos adulterados que o servidor deve ignorar:
            unitPriceCents: 1,
            lineTotalCents: 1,
            priceCents: 1,
            totalCents: 1,
            name: "Hack",
          },
        ],
        // adulteração no topo também
        totalCents: 1,
      },
    });
    expect(res.statusCode).toBe(201);
    const order = res.json().order;
    // (2890 + 200 + 400 + 500) * 2 = 7980
    expect(order.totalCents).toBe(7980);
    expect(order.items[0].name).toBe("Pão com picanha");
    expect(order.items[0].unitPriceCents).toBe(2890);
    expect(order.items[0].lineTotalCents).toBe(7980);
  });

  it("rejeita opção inválida (de outro grupo/item) no pedido", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "inv@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-inv",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-inv/m/${menu.tableCode}/orders`,
      payload: { items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [999999] }] },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toMatch(/inválid/i);
  });

  it("rejeita pedido quando opção obrigatória (escolha única) está ausente", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "ob@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-ob",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-ob/m/${menu.tableCode}/orders`,
      payload: { items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [] }] },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toMatch(/Selecione|Pão/);
  });

  it("rejeita pedido quando múltipla escolha excede o máximo", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "max@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-max",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const g2 = await ctx.app.inject({
      method: "POST",
      url: `/api/items/${menu.itemId}/option-groups`,
      headers: { cookie: a.cookie },
      payload: { name: "Adicionais", kind: "multipla", minChoices: 0, maxChoices: 1 },
    });
    const g2id = g2.json().optionGroup.id as number;
    const a1 = await ctx.app.inject({
      method: "POST",
      url: `/api/option-groups/${g2id}/options`,
      headers: { cookie: a.cookie },
      payload: { name: "Queijo", priceCents: 400 },
    });
    const a2 = await ctx.app.inject({
      method: "POST",
      url: `/api/option-groups/${g2id}/options`,
      headers: { cookie: a.cookie },
      payload: { name: "Bacon", priceCents: 500 },
    });
    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-max/m/${menu.tableCode}/orders`,
      payload: {
        items: [
          {
            menuItemId: menu.itemId,
            quantity: 1,
            selectedOptionIds: [menu.optionIds[0], a1.json().option.id, a2.json().option.id],
          },
        ],
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toMatch(/máximo/);
  });

  it("rejeita pedido quando múltipla escolha fica abaixo do mínimo", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "min@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-min",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const g2 = await ctx.app.inject({
      method: "POST",
      url: `/api/items/${menu.itemId}/option-groups`,
      headers: { cookie: a.cookie },
      payload: { name: "Molhos", kind: "multipla", minChoices: 2, maxChoices: 3 },
    });
    const g2id = g2.json().optionGroup.id as number;
    const m1 = await ctx.app.inject({
      method: "POST",
      url: `/api/option-groups/${g2id}/options`,
      headers: { cookie: a.cookie },
      payload: { name: "Alho", priceCents: 0 },
    });
    await ctx.app.inject({
      method: "POST",
      url: `/api/option-groups/${g2id}/options`,
      headers: { cookie: a.cookie },
      payload: { name: "Ervas", priceCents: 0 },
    });
    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-min/m/${menu.tableCode}/orders`,
      payload: {
        items: [
          {
            menuItemId: menu.itemId,
            quantity: 1,
            selectedOptionIds: [menu.optionIds[0], m1.json().option.id],
          },
        ],
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toMatch(/pelo menos/);
  });

  it("recusa pedido para casa fechada", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "fe@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-fechada",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    await ctx.app.inject({
      method: "PATCH",
      url: "/api/establishment",
      headers: { cookie: a.cookie },
      payload: {
        name: "Casa",
        slug: "casa-fechada",
        city: "São Paulo",
        whatsapp: null,
        isOpen: false,
        serviceFeePercent: 0,
        kdsAttentionMin: 10,
        kdsLateMin: 20,
      },
    });
    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-fechada/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toMatch(/fechada/);
  });

  it("recusa pedido com item indisponível", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "ind@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-ind",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/items/${menu.itemId}`,
      headers: { cookie: a.cookie },
      payload: { available: false },
    });
    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-ind/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toMatch(/não está disponível/);
  });

  it("recusa pedido com código de mesa errado", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "mesa@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-mesa",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const res = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-mesa/m/codigo-errado/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
      },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe("cooldown por mesa", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp({ COMANDE_ORDER_COOLDOWN_SECONDS: "1" });
  });
  afterEach(async () => {
    await ctx.app.close();
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("recusa pedido repetido antes do cooldown (anti-abuso por mesa) e aceita depois que o tempo passa", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "cd@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-cd",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const payload = {
      items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
    };
    const first = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-cd/m/${menu.tableCode}/orders`,
      payload,
    });
    expect(first.statusCode).toBe(201);
    const second = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-cd/m/${menu.tableCode}/orders`,
      payload,
    });
    expect(second.statusCode).toBe(429);
    expect(second.json().message).toMatch(/Aguarde/);

    await new Promise((r) => setTimeout(r, 1100));
    const third = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-cd/m/${menu.tableCode}/orders`,
      payload,
    });
    expect(third.statusCode).toBe(201);
  });
});

describe("status, cancelamento e numeração diária", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp({ COMANDE_ORDER_COOLDOWN_SECONDS: "0" });
  });
  afterEach(async () => {
    vi.useRealTimers();
    await ctx.app.close();
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("aplica todas as transições válidas e rejeita inválidas", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "st@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-st",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const mk = async () => {
      const r = await ctx.app.inject({
        method: "POST",
        url: `/api/public/c/casa-st/m/${menu.tableCode}/orders`,
        payload: {
          items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
        },
      });
      expect(r.statusCode).toBe(201);
      return r.json().order.id as number;
    };
    const patch = (id: number, status: string, extra: Record<string, unknown> = {}) =>
      ctx.app.inject({
        method: "PATCH",
        url: `/api/orders/${id}/status`,
        headers: { cookie: a.cookie },
        payload: { status, ...extra },
      });

    // novo -> preparando -> pronto -> entregue
    const id1 = await mk();
    expect((await patch(id1, "preparando")).statusCode).toBe(200);
    expect((await patch(id1, "pronto")).statusCode).toBe(200);
    expect((await patch(id1, "entregue")).statusCode).toBe(200);
    // terminal: não pode mudar
    expect((await patch(id1, "cancelado", { cancelReason: "x" })).statusCode).toBe(400);

    // novo -> cancelado
    const id2 = await mk();
    expect((await patch(id2, "cancelado", { cancelReason: "Cliente desistiu" })).statusCode).toBe(
      200,
    );
    expect((await patch(id2, "preparando")).statusCode).toBe(400);

    // preparando -> cancelado
    const id3 = await mk();
    expect((await patch(id3, "preparando")).statusCode).toBe(200);
    expect((await patch(id3, "cancelado", { cancelReason: "Sem ingrediente" })).statusCode).toBe(
      200,
    );

    // pronto -> cancelado
    const id4 = await mk();
    expect((await patch(id4, "preparando")).statusCode).toBe(200);
    expect((await patch(id4, "pronto")).statusCode).toBe(200);
    expect((await patch(id4, "cancelado", { cancelReason: "Não buscou" })).statusCode).toBe(200);

    // inválidas: pular etapas / voltar
    const id5 = await mk();
    expect((await patch(id5, "pronto")).statusCode).toBe(400);
    expect((await patch(id5, "entregue")).statusCode).toBe(400);
    expect((await patch(id5, "preparando")).statusCode).toBe(200);
    expect((await patch(id5, "novo")).statusCode).toBe(400);
    expect((await patch(id5, "entregue")).statusCode).toBe(400);
    expect((await patch(id5, "pronto")).statusCode).toBe(200);
    expect((await patch(id5, "preparando")).statusCode).toBe(400);
  });

  it("exige motivo ao cancelar pedido", async () => {
    const a = await register(ctx.app, {
      name: "Ana",
      email: "mot@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-mot",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const r = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-mot/m/${menu.tableCode}/orders`,
      payload: {
        items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
      },
    });
    const id = r.json().order.id as number;
    const noReason = await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${id}/status`,
      headers: { cookie: a.cookie },
      payload: { status: "cancelado" },
    });
    expect(noReason.statusCode).toBe(400);
    expect(noReason.json().message).toMatch(/motivo/i);
    const empty = await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${id}/status`,
      headers: { cookie: a.cookie },
      payload: { status: "cancelado", cancelReason: "   " },
    });
    expect(empty.statusCode).toBe(400);
  });

  it("numeração diária reinicia no dia seguinte (relógio controlável)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-05-10T12:00:00-03:00")); // dia 1 em SP
    const a = await register(ctx.app, {
      name: "Ana",
      email: "day@a.com",
      password: "segredo123",
      establishmentName: "Casa",
      slug: "casa-day",
    });
    const menu = await setupMenu(ctx.app, a.cookie);
    const payload = {
      items: [{ menuItemId: menu.itemId, quantity: 1, selectedOptionIds: [menu.optionIds[0]] }],
    };
    const r1 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-day/m/${menu.tableCode}/orders`,
      payload,
    });
    expect(r1.statusCode).toBe(201);
    expect(r1.json().order.dailyNumber).toBe(1);
    const r2 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-day/m/${menu.tableCode}/orders`,
      payload,
    });
    expect(r2.statusCode).toBe(201);
    expect(r2.json().order.dailyNumber).toBe(2);

    // dia seguinte
    vi.setSystemTime(new Date("2026-05-11T12:00:00-03:00"));
    const r3 = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-day/m/${menu.tableCode}/orders`,
      payload,
    });
    expect(r3.statusCode).toBe(201);
    expect(r3.json().order.dailyNumber).toBe(1);
    vi.useRealTimers();
  });
});
