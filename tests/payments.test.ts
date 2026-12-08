import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/server/app.js";
import { loadConfig } from "../src/server/config.js";
import {
  addMonthsClamped,
  paymentStatus,
  splitInstallments,
} from "../src/server/domain/payments.js";

function cookieHeader(setCookie: string | string[] | undefined): string {
  if (!setCookie) return "";
  const arr = Array.isArray(setCookie) ? setCookie : [setCookie];
  return arr.map((c) => c.split(";")[0]).join("; ");
}

async function makeApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comande-pay-"));
  const dbPath = path.join(dir, "test.sqlite");
  const config = loadConfig({
    NODE_ENV: "test",
    PORT: "0",
    COMANDE_DB_PATH: dbPath,
    COMANDE_BASE_URL: "http://127.0.0.1:3000",
    COMANDE_RATE_LIMIT: "1000",
    COMANDE_SESSION_SECRET: "test-secret-pay",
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
  return { app, dir };
}

async function registerEst(app: FastifyInstance, email: string, slug: string) {
  const reg = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    payload: {
      name: "Dona Teste",
      email,
      password: "segredo123",
      establishmentName: `Casa ${slug}`,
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
      name: `Casa ${slug}`,
      slug,
      city: "São Paulo",
      whatsapp: "11999990000",
      isOpen: true,
      serviceFeePercent: 0,
      kdsAttentionMin: 10,
      kdsLateMin: 20,
    },
  });
  return cookie;
}

async function setupItemAndTable(app: FastifyInstance, cookie: string, priceCents = 10000) {
  const cat = await app.inject({
    method: "POST",
    url: "/api/categories",
    headers: { cookie },
    payload: { name: "Pratos" },
  });
  const categoryId = cat.json().category.id as number;
  const item = await app.inject({
    method: "POST",
    url: `/api/categories/${categoryId}/items`,
    headers: { cookie },
    payload: {
      categoryId,
      name: "Prato Feito",
      description: "Completo",
      priceCents,
      tags: [],
      available: true,
    },
  });
  const itemId = item.json().item.id as number;
  const tbl = await app.inject({
    method: "POST",
    url: "/api/tables",
    headers: { cookie },
    payload: { name: "Mesa 01" },
  });
  const tableId = tbl.json().table.id as number;
  const tables = await app.inject({ method: "GET", url: "/api/tables", headers: { cookie } });
  const tableCode = (tables.json().tables as Array<{ id: number; code: string }>).find(
    (t) => t.id === tableId,
  )!.code;
  return { itemId, tableId, tableCode };
}

describe("domínio de pagamentos", () => {
  it("divide parcelas com resto na última parcela e vencimentos mensais", () => {
    const plan = splitInstallments(10000, 3, "2026-01-31");
    expect(plan).toEqual([
      { installmentNumber: 1, installmentsTotal: 3, amountCents: 3333, dueDate: "2026-01-31" },
      { installmentNumber: 2, installmentsTotal: 3, amountCents: 3333, dueDate: "2026-02-28" },
      { installmentNumber: 3, installmentsTotal: 3, amountCents: 3334, dueDate: "2026-03-31" },
    ]);
    expect(plan.reduce((s, p) => s + p.amountCents, 0)).toBe(10000);
  });

  it("respeita ano bissexto ao somar meses em fim de mês", () => {
    expect(addMonthsClamped("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonthsClamped("2026-01-31", 1)).toBe("2026-02-28");
  });

  it("calcula paymentStatus corretamente", () => {
    expect(paymentStatus(0, 5000)).toBe("pendente");
    expect(paymentStatus(2500, 5000)).toBe("parcial");
    expect(paymentStatus(5000, 5000)).toBe("pago");
  });
});

describe("API de pagamentos, conta da mesa e relatórios", () => {
  let ctx: Awaited<ReturnType<typeof makeApp>>;
  beforeEach(async () => {
    ctx = await makeApp();
  });
  afterEach(async () => {
    await ctx.app.close();
    fs.rmSync(ctx.dir, { recursive: true, force: true });
  });

  it("registra pagamento integral, metade, valor livre e rejeita valor maior que o resto", async () => {
    const cookie = await registerEst(ctx.app, "a@pay.com", "casa-a");
    const { itemId } = await setupItemAndTable(ctx.app, cookie, 10000);

    // Pedido 1: integral
    const o1Res = await ctx.app.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie },
      payload: { origin: "balcao", items: [{ menuItemId: itemId, quantity: 1 }] },
    });
    expect(o1Res.statusCode).toBe(201);
    const o1 = o1Res.json().order;
    const p1 = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${o1.id}/payments`,
      headers: { cookie },
      payload: { method: "pix", mode: "integral" },
    });
    expect(p1.statusCode).toBe(201);
    expect(p1.json().paymentSummary).toEqual({
      totalCents: 10000,
      paidCents: 10000,
      remainingCents: 0,
      status: "pago",
    });
    expect(p1.json().created[0].receiptCode).toMatch(/^RCB-\d{6}$/);

    // Pedido 2: metade + valor livre + rejeita excesso
    const o2Res = await ctx.app.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie },
      payload: {
        origin: "retirada",
        customerName: "Bia",
        items: [{ menuItemId: itemId, quantity: 1 }],
      },
    });
    const o2 = o2Res.json().order;

    const half = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${o2.id}/payments`,
      headers: { cookie },
      payload: { method: "dinheiro", mode: "metade" },
    });
    expect(half.statusCode).toBe(201);
    expect(half.json().paymentSummary.paidCents).toBe(5000);
    expect(half.json().paymentSummary.status).toBe("parcial");

    // Excesso rejeitado
    const tooMuch = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${o2.id}/payments`,
      headers: { cookie },
      payload: { method: "pix", mode: "valor", amountCents: 6000 },
    });
    expect(tooMuch.statusCode).toBe(400);

    // Valor livre exato
    const rest = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${o2.id}/payments`,
      headers: { cookie },
      payload: { method: "cartao_debito", mode: "valor", amountCents: 5000 },
    });
    expect(rest.statusCode).toBe(201);
    expect(rest.json().paymentSummary.status).toBe("pago");

    // Acompanhamento público inclui paymentSummary
    const pub = await ctx.app.inject({
      method: "GET",
      url: `/api/public/orders/${o2.publicToken}`,
    });
    expect(pub.statusCode).toBe(200);
    expect(pub.json().order.paymentSummary.status).toBe("pago");
  });

  it("parcelado cria N linhas (1ª paga, demais pendentes), permite baixar, estornar e ver recibo", async () => {
    const cookie = await registerEst(ctx.app, "b@pay.com", "casa-b");
    const { itemId } = await setupItemAndTable(ctx.app, cookie, 10000);
    const oRes = await ctx.app.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie },
      payload: {
        origin: "balcao",
        customerName: "Carlos",
        items: [{ menuItemId: itemId, quantity: 1 }],
      },
    });
    const orderId = oRes.json().order.id as number;

    const parc = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/payments`,
      headers: { cookie },
      payload: {
        method: "cartao_credito",
        mode: "parcelado",
        installments: 3,
        firstDueDate: "2026-01-31",
      },
    });
    expect(parc.statusCode).toBe(201);
    const created = parc.json().created as Array<{
      id: number;
      status: string;
      amountCents: number;
      dueDate: string;
      receiptCode: string;
    }>;
    expect(created).toHaveLength(3);
    expect(created[0]!.status).toBe("pago");
    expect(created[0]!.amountCents).toBe(3333);
    expect(created[1]!.status).toBe("pendente");
    expect(created[1]!.dueDate).toBe("2026-02-28");
    expect(created[2]!.status).toBe("pendente");
    expect(created[2]!.amountCents).toBe(3334);

    // Dar baixa na 2ª parcela
    const baixar = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/payments/${created[1]!.id}/baixar`,
      headers: { cookie },
    });
    expect(baixar.statusCode).toBe(200);
    expect(baixar.json().paymentSummary.paidCents).toBe(6666);

    // Não pode dar baixa duas vezes
    const baixarDup = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/payments/${created[1]!.id}/baixar`,
      headers: { cookie },
    });
    expect(baixarDup.statusCode).toBe(400);

    // Estornar 1ª parcela mantém registro e devolve saldo
    const est = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/payments/${created[0]!.id}/estornar`,
      headers: { cookie },
    });
    expect(est.statusCode).toBe(200);
    expect(est.json().payment.status).toBe("estornado");
    expect(est.json().paymentSummary.paidCents).toBe(3333);

    // Recibo
    const recibo = await ctx.app.inject({
      method: "GET",
      url: `/api/orders/${orderId}/payments/${created[1]!.id}/recibo`,
      headers: { cookie },
    });
    expect(recibo.statusCode).toBe(200);
    expect(recibo.json().receipt.receiptCode).toBe(created[1]!.receiptCode);
    expect(recibo.json().receipt.installmentNumber).toBe(2);
    expect(recibo.json().receipt.installmentsTotal).toBe(3);
  });

  it("rejeita pagamento em pedido cancelado e protege contra IDOR", async () => {
    const cookieA = await registerEst(ctx.app, "idor-a@pay.com", "idor-a");
    const cookieB = await registerEst(ctx.app, "idor-b@pay.com", "idor-b");
    const { itemId, tableId } = await setupItemAndTable(ctx.app, cookieA, 5000);

    const o1 = await ctx.app.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie: cookieA },
      payload: { origin: "balcao", items: [{ menuItemId: itemId, quantity: 1 }] },
    });
    const orderId = o1.json().order.id as number;

    // Estabelecimento B não vê nem registra pagamento no pedido de A
    const idorGet = await ctx.app.inject({
      method: "GET",
      url: `/api/orders/${orderId}/payments`,
      headers: { cookie: cookieB },
    });
    expect(idorGet.statusCode).toBe(404);
    const idorPost = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/payments`,
      headers: { cookie: cookieB },
      payload: { method: "pix", mode: "integral" },
    });
    expect(idorPost.statusCode).toBe(404);
    const idorConta = await ctx.app.inject({
      method: "GET",
      url: `/api/tables/${tableId}/conta`,
      headers: { cookie: cookieB },
    });
    expect(idorConta.statusCode).toBe(404);

    // Cancela pedido de A e tenta pagar
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${orderId}/status`,
      headers: { cookie: cookieA },
      payload: { status: "cancelado", cancelReason: "Desistiu" },
    });
    const payCanceled = await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/payments`,
      headers: { cookie: cookieA },
      payload: { method: "pix", mode: "integral" },
    });
    expect(payCanceled.statusCode).toBe(400);
  });

  it("conta da mesa, relatório recebido/a receber e CSV com pago_centavos/resto_centavos", async () => {
    const cookie = await registerEst(ctx.app, "rel@pay.com", "casa-rel");
    const { itemId, tableId, tableCode } = await setupItemAndTable(ctx.app, cookie, 4000);

    // Cria pedido na mesa via rota pública
    const ordRes = await ctx.app.inject({
      method: "POST",
      url: `/api/public/c/casa-rel/m/${tableCode}/orders`,
      payload: { customerName: "Mesa Cliente", items: [{ menuItemId: itemId, quantity: 1 }] },
    });
    expect(ordRes.statusCode).toBe(201);
    const orderId = ordRes.json().order.id as number;

    // Mesa mostra 1 pedido em aberto com 4000
    const tables1 = await ctx.app.inject({
      method: "GET",
      url: "/api/tables",
      headers: { cookie },
    });
    expect(tables1.json().tables[0].openOrdersCount).toBe(1);
    expect(tables1.json().tables[0].openTotalCents).toBe(4000);

    // Paga metade (2000) em 2x (1ª paga, 2ª pendente)
    await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/payments`,
      headers: { cookie },
      payload: { method: "pix", mode: "parcelado", installments: 2 },
    });

    // Entrega o pedido: como ainda falta 2000, continua na conta da mesa
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${orderId}/status`,
      headers: { cookie },
      payload: { status: "preparando" },
    });
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${orderId}/status`,
      headers: { cookie },
      payload: { status: "pronto" },
    });
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/orders/${orderId}/status`,
      headers: { cookie },
      payload: { status: "entregue" },
    });

    const conta1 = await ctx.app.inject({
      method: "GET",
      url: `/api/tables/${tableId}/conta`,
      headers: { cookie },
    });
    expect(conta1.statusCode).toBe(200);
    expect(conta1.json().totals.ordersCount).toBe(1);
    expect(conta1.json().totals.paidCents).toBe(2000);
    expect(conta1.json().totals.remainingCents).toBe(2000);

    // Relatório mostra recebido = 2000, a receber = 2000, 1 parcela pendente
    const today = new Date().toISOString().slice(0, 10);
    const from = "2020-01-01";
    const to = "2030-12-31";
    const sum = await ctx.app.inject({
      method: "GET",
      url: `/api/reports/summary?from=${from}&to=${to}`,
      headers: { cookie },
    });
    expect(sum.statusCode).toBe(200);
    expect(sum.json().revenueCents).toBe(4000);
    expect(sum.json().receivedCents).toBe(2000);
    expect(sum.json().toReceiveCents).toBe(2000);
    expect(sum.json().pendingInstallments).toHaveLength(1);

    // CSV inclui pago_centavos e resto_centavos
    const csv = await ctx.app.inject({
      method: "GET",
      url: `/api/reports/export.csv?from=${from}&to=${to}`,
      headers: { cookie },
    });
    expect(csv.statusCode).toBe(200);
    expect(csv.payload).toContain("pago_centavos;resto_centavos");
    expect(csv.payload).toContain(";4000;40,00;2000;2000;");

    // Quita a 2ª parcela -> pedido entregue e pago sai da conta da mesa
    const pendingId = sum.json().pendingInstallments[0].id as number;
    await ctx.app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/payments/${pendingId}/baixar`,
      headers: { cookie },
    });
    const conta2 = await ctx.app.inject({
      method: "GET",
      url: `/api/tables/${tableId}/conta`,
      headers: { cookie },
    });
    expect(conta2.json().totals.ordersCount).toBe(0);
    expect(conta2.json().totals.remainingCents).toBe(0);
    void today;
  });
});
