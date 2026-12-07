import { test, expect } from "@playwright/test";
import { loginAsDemo } from "./helpers";

test("cardápio: sacola animada atualiza total ao adicionar item rápido", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();

  const login = await context.request.post(`${baseURL}/api/auth/login`, {
    data: { email: "demo@comande.local", password: "comande123" },
  });
  expect(login.ok()).toBeTruthy();
  const tablesRes = await context.request.get(`${baseURL}/api/tables`);
  const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
  const mesa = tables.find((t) => t.name === "Mesa 01") ?? tables[0]!;

  await page.goto(`/c/cantina-do-largo/m/${mesa.code}`);
  await expect(page.getByRole("heading", { name: "Cantina do Largo" })).toBeVisible();

  const bagCount = page.locator("[data-bag-count]");
  const bagTotal = page.locator("[data-bag-total]");
  await expect(bagCount).toHaveText("0");
  await expect(bagTotal).toContainText("0,00");

  // Item sem opção obrigatória: Veggie da horta
  await page.getByRole("button", { name: "Incluir Veggie da horta na sacola" }).click();

  await expect(bagCount).toHaveText("1", { timeout: 5000 });
  await expect(bagTotal).not.toContainText("0,00");

  await context.close();
});

test("cardápio: reduced-motion atualiza sacola imediatamente sem animação", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();

  const login = await context.request.post(`${baseURL}/api/auth/login`, {
    data: { email: "demo@comande.local", password: "comande123" },
  });
  expect(login.ok()).toBeTruthy();
  const tablesRes = await context.request.get(`${baseURL}/api/tables`);
  const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
  const mesa = tables.find((t) => t.name === "Mesa 01") ?? tables[0]!;

  await page.goto(`/c/cantina-do-largo/m/${mesa.code}`);
  await expect(page.getByRole("heading", { name: "Cantina do Largo" })).toBeVisible();

  await page.getByRole("button", { name: "Incluir Veggie da horta na sacola" }).click();

  await expect(page.locator(".flying-plate")).toHaveCount(0);
  await expect(page.locator("[data-bag-aside]")).not.toHaveClass(/is-flash/);
  await expect(page.locator("[data-bag-count]")).toHaveText("1");

  await context.close();
});

test("cozinha: pedido novo entra com classe de entrada order-enter", async ({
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
  await page.goto("/cozinha");
  await expect(page.getByText("Ao vivo")).toBeVisible({ timeout: 15_000 });

  const tablesRes = await context.request.get(`${baseURL}/api/tables`);
  const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
  const mesa = tables.find((t) => t.name === "Mesa 05") ?? tables[0]!;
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
  const customer = `Entrada ${Date.now().toString(36)}`;
  const orderRes = await context.request.post(
    `${baseURL}/api/public/c/cantina-do-largo/m/${mesa.code}/orders`,
    {
      data: {
        customerName: customer,
        items: [{ menuItemId: item.id, quantity: 1, selectedOptionIds: optionIds }],
      },
    },
  );
  expect(orderRes.ok()).toBeTruthy();

  const card = page.locator("article", { hasText: customer });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card).toHaveClass(/order-enter/);

  await context.close();
});
