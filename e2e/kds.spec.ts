import { test, expect } from "@playwright/test";
import { loginAsDemo, expectNoHorizontalOverflow, runAxe } from "./helpers";

test("KDS: acessibilidade e sem overflow em 1920/1440/768/360", async ({ browser }) => {
  for (const vp of [
    { width: 1920, height: 1080, name: "1920" },
    { width: 1440, height: 900, name: "1440" },
    { width: 768, height: 1024, name: "768" },
    { width: 360, height: 800, name: "360" },
  ]) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: "pt-BR",
    });
    const page = await context.newPage();
    await loginAsDemo(page);
    await page.goto("/cozinha");
    await expect(page.getByText("Cozinha", { exact: true })).toBeVisible();
    await expect(page.getByText("Ao vivo")).toBeVisible({ timeout: 15_000 });
    await expectNoHorizontalOverflow(page);
    await runAxe(page, `kds ${vp.name}`);
    await context.close();
  }
});

test("KDS: som liga/desliga", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();
  await loginAsDemo(page);
  await page.goto("/cozinha");
  await expect(page.getByText("Ao vivo")).toBeVisible({ timeout: 15_000 });

  const btn = page.getByRole("button", { name: /Som desligado|Som ligado/ });
  await expect(btn).toHaveAttribute("aria-pressed", "false");
  await expect(btn).toContainText("Som desligado");
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  await expect(btn).toContainText("Som ligado");
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "false");
  await expect(btn).toContainText("Som desligado");

  await context.close();
});

test("KDS: urgência muda de cor por tempo (relógio controlado)", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    locale: "pt-BR",
  });
  const page = await context.newPage();

  // relógio controlado, sincronizado com o tempo real do servidor
  await page.clock.install({ time: new Date() });
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("demo@comande.local");
  await page.getByLabel("Senha").fill("comande123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/painel/);
  await page.goto("/cozinha");
  await expect(page.getByText("Ao vivo")).toBeVisible({ timeout: 15_000 });

  // cria pedido via API
  const tablesRes = await context.request.get(`${baseURL}/api/tables`);
  const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
  const mesa = tables.find((t) => t.name === "Mesa 03") ?? tables[2] ?? tables[0]!;
  const menuRes = await context.request.get(
    `${baseURL}/api/public/c/cantina-do-largo/m/${mesa.code}`,
  );
  const menu = (await menuRes.json()) as {
    categories: Array<{
      items: Array<{
        id: number;
        available: boolean;
        optionGroups: Array<{ options: Array<{ id: number }> }>;
      }>;
    }>;
  };
  const item = menu.categories.flatMap((c) => c.items).find((i) => i.available)!;
  const optionIds = item.optionGroups.flatMap((g) => (g.options.length ? [g.options[0]!.id] : []));
  const orderRes = await context.request.post(
    `${baseURL}/api/public/c/cantina-do-largo/m/${mesa.code}/orders`,
    { data: { items: [{ menuItemId: item.id, quantity: 1, selectedOptionIds: optionIds }] } },
  );
  expect(orderRes.ok()).toBeTruthy();

  // pedido aparece e começa "No tempo"
  await expect(page.getByText("Mesa 03")).toBeVisible({ timeout: 15_000 });
  const card = page.locator("article").filter({ hasText: "Mesa 03" }).first();
  await expect(card.getByText("No tempo")).toBeVisible();

  // avança 11 minutos -> atenção (padrão 10 min)
  await page.clock.fastForward("11:00");
  await expect(card.getByText("Atenção")).toBeVisible({ timeout: 10_000 });

  // avança mais 10 minutos (total 21) -> atrasado (padrão 20 min)
  await page.clock.fastForward("10:00");
  await expect(card.getByText("Atrasado")).toBeVisible({ timeout: 10_000 });

  await context.close();
});

test("KDS: queda do WebSocket mostra Reconectando e re-sincroniza ao voltar", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();
  await loginAsDemo(page);

  // bloqueia WS para simular queda
  let blockWs = true;
  await context.routeWebSocket("**/ws/painel", (ws) => {
    if (blockWs) {
      ws.close();
      return;
    }
    const server = ws.connectToServer();
    ws.onMessage((message) => server.send(message));
    server.onMessage((message) => ws.send(message));
  });

  await page.goto("/cozinha");
  await expect(page.getByText("Reconectando...").first()).toBeVisible({ timeout: 15_000 });

  // remove bloqueio e recarrega para reconectar
  blockWs = false;
  await page.goto("/cozinha");
  await expect(page.getByText("Ao vivo")).toBeVisible({ timeout: 20_000 });

  // cria pedido após reconectar e verifica ressincronização ao vivo
  const tablesRes = await context.request.get(`${baseURL}/api/tables`);
  const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
  const mesa = tables.find((t) => t.name === "Mesa 04") ?? tables[3] ?? tables[0]!;
  const menuRes = await context.request.get(
    `${baseURL}/api/public/c/cantina-do-largo/m/${mesa.code}`,
  );
  const menu = (await menuRes.json()) as {
    categories: Array<{
      items: Array<{
        id: number;
        available: boolean;
        optionGroups: Array<{ options: Array<{ id: number }> }>;
      }>;
    }>;
  };
  const item = menu.categories.flatMap((c) => c.items).find((i) => i.available)!;
  const optionIds = item.optionGroups.flatMap((g) => (g.options.length ? [g.options[0]!.id] : []));
  const orderRes = await context.request.post(
    `${baseURL}/api/public/c/cantina-do-largo/m/${mesa.code}/orders`,
    { data: { items: [{ menuItemId: item.id, quantity: 1, selectedOptionIds: optionIds }] } },
  );
  expect(orderRes.ok()).toBeTruthy();
  await expect(page.getByText("Mesa 04")).toBeVisible({ timeout: 15_000 });

  await context.close();
});
