import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const shotsDir = path.join(root, "docs", "screenshots");

async function ensureShotsDir() {
  fs.mkdirSync(shotsDir, { recursive: true });
}

async function saveShot(page: Page, name: string) {
  await ensureShotsDir();
  await page.screenshot({ path: path.join(shotsDir, name), fullPage: true });
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const el = document.documentElement;
    return {
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      diff: el.scrollWidth - el.clientWidth,
    };
  });
  expect(overflow.diff, `overflow horizontal: ${JSON.stringify(overflow)}`).toBeLessThanOrEqual(2);
}

async function runAxe(page: Page, contextName: string) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(serious, `Axe ${contextName}: ${serious.map((v) => v.id).join(", ")}`).toEqual([]);
}

async function loginAsDemo(page: Page) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("demo@comande.local");
  await page.getByLabel("Senha").fill("comande123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/painel/);
}

test("fluxo completo: cliente pede pelo QR, cozinha recebe ao vivo e status chega ao cliente", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await ensureShotsDir();

  const ownerContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const ownerPage = await ownerContext.newPage();
  await loginAsDemo(ownerPage);
  await expect(ownerPage.getByRole("heading", { name: "Pedidos" })).toBeVisible();
  await saveShot(ownerPage, "painel-pedidos-1440.png");

  const tablesRes = await ownerPage.request.get(`${baseURL}/api/tables`);
  expect(tablesRes.ok()).toBeTruthy();
  const tablesJson = (await tablesRes.json()) as {
    tables: Array<{ name: string; code: string; url: string }>;
  };
  const mesa1 = tablesJson.tables.find((t) => t.name === "Mesa 01") ?? tablesJson.tables[0];
  expect(mesa1).toBeTruthy();

  const kdsPage = await ownerContext.newPage();
  await kdsPage.setViewportSize({ width: 1920, height: 1080 });
  await kdsPage.goto("/cozinha");
  await expect(kdsPage.getByText("Cozinha", { exact: true })).toBeVisible();
  await expect(kdsPage.getByText("Ao vivo")).toBeVisible({ timeout: 15_000 });
  await saveShot(kdsPage, "kds-1920.png");
  await expectNoHorizontalOverflow(kdsPage);

  const clientContext = await browser.newContext({
    viewport: { width: 360, height: 800 },
    locale: "pt-BR",
  });
  const clientPage = await clientContext.newPage();
  await clientPage.goto(`/c/cantina-do-largo/m/${mesa1!.code}`);
  await expect(clientPage.getByRole("heading", { name: "Cantina do Largo" })).toBeVisible();
  await expectNoHorizontalOverflow(clientPage);
  await saveShot(clientPage, "cardapio-cliente-360.png");

  await clientPage.getByRole("heading", { name: "Pão com picanha" }).click();
  await expect(clientPage.getByRole("dialog", { name: /Pão com picanha/i })).toBeVisible();
  await clientPage.getByRole("button", { name: /Adicionar/ }).click();

  // ao adicionar, o carrinho abre automaticamente
  await expect(clientPage.getByRole("dialog", { name: "Seu pedido" })).toBeVisible({
    timeout: 15_000,
  });
  await clientPage.getByRole("button", { name: "Continuar" }).click();
  await expect(clientPage.getByRole("dialog", { name: "Finalizar pedido" })).toBeVisible({
    timeout: 15_000,
  });
  const customer = `Cliente ${Date.now().toString(36)}`;
  await clientPage.getByLabel("Seu nome (opcional)").fill(customer);
  await clientPage.getByLabel("Observação do pedido (opcional)").fill("sem cebola");
  await saveShot(clientPage, "checkout-cliente-360.png");
  await clientPage.getByRole("button", { name: "Enviar pedido" }).click();

  await clientPage.waitForURL(/\/c\/cantina-do-largo\/pedido\//);
  await expect(clientPage.getByText("A casa recebeu seu pedido.")).toBeVisible();
  await expect(clientPage.getByText("Pão com picanha")).toBeVisible();
  await expect(clientPage.getByText("Atualização ao vivo")).toBeVisible({ timeout: 15_000 });
  await saveShot(clientPage, "acompanhamento-cliente-360.png");
  await expectNoHorizontalOverflow(clientPage);

  // O banco do e2e é compartilhado entre os testes: o pedido deste teste é achado pelo nome único do cliente.
  const card = kdsPage.locator("article", { hasText: customer });
  await expect(card.getByText("Mesa 01")).toBeVisible({ timeout: 15_000 });
  await expect(card.getByText("Pão com picanha")).toBeVisible();
  await expect(card.getByText("sem cebola", { exact: false })).toBeVisible();
  await saveShot(kdsPage, "kds-com-pedido-1920.png");

  await card.getByRole("button", { name: "Começar preparo" }).click();
  await expect(clientPage.getByText("Preparando").first()).toBeVisible({ timeout: 15_000 });

  await card.getByRole("button", { name: "Marcar pronto" }).click();
  await expect(clientPage.getByText("Pronto").first()).toBeVisible({ timeout: 15_000 });
  await saveShot(clientPage, "acompanhamento-pronto-360.png");

  await card.getByRole("button", { name: "Entregue" }).click();
  await expect(clientPage.getByText("Entregue").first()).toBeVisible({ timeout: 15_000 });

  await ownerContext.close();
  await clientContext.close();
});

test("landing e páginas principais em 1440/768/360 sem overflow horizontal", async ({
  browser,
}) => {
  for (const viewport of [
    { width: 1440, height: 900, name: "1440" },
    { width: 768, height: 1024, name: "768" },
    { width: 360, height: 800, name: "360" },
  ]) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      locale: "pt-BR",
    });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await saveShot(page, `landing-${viewport.name}.png`);
    if (viewport.width === 1440) await runAxe(page, "landing 1440");
    await context.close();
  }
});

test("fluxo de autenticação e onboarding básico", async ({ browser }) => {
  const unique = Date.now();
  const email = `dono-${unique}@teste.local`;
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();

  await page.goto("/criar-conta");
  await page.getByLabel("Seu nome").fill("Dono Teste");
  await page.getByLabel("Nome da casa").fill("Casa Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("segredo123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(/\/painel\/comecar/);
  await expect(page.getByRole("heading", { name: "Prepare sua casa" })).toBeVisible();
  await saveShot(page, "onboarding-1440.png");
  await runAxe(page, "onboarding");

  await page.getByLabel("Nome da casa").fill("Casa Teste");
  await page.getByRole("button", { name: "Abrir meu painel" }).click();
  await page.waitForURL(/\/painel/);
  await expect(page.getByRole("heading", { name: "Pedidos" })).toBeVisible();

  // cardápio
  await page.getByRole("link", { name: "Cardápio" }).click();
  await expect(page.getByRole("heading", { name: "Editor do cardápio" })).toBeVisible();
  await saveShot(page, "editor-cardapio-1440.png");

  // mesas
  await page.getByRole("link", { name: "Mesas e QR" }).click();
  await expect(page.getByRole("heading", { name: "Mesas e QR" })).toBeVisible();
  await saveShot(page, "mesas-qr-1440.png");

  // relatórios
  await page.getByRole("link", { name: "Relatórios" }).click();
  await expect(page.getByRole("heading", { name: "Resumo do período" })).toBeVisible();
  await saveShot(page, "relatorios-1440.png");

  // configurações
  await page.getByRole("link", { name: "Configurações" }).click();
  await expect(page.getByRole("heading", { name: "Sua casa" })).toBeVisible();
  await saveShot(page, "configuracoes-1440.png");

  // logout/login
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL(/\/entrar/);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/painel/);

  await context.close();
});
