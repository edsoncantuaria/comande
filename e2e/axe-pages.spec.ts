import { test, expect } from "@playwright/test";
import { expectNoHorizontalOverflow, runAxe, loginAsDemo } from "./helpers";

const viewports = [
  { width: 1440, height: 900, name: "1440" },
  { width: 768, height: 1024, name: "768" },
  { width: 360, height: 800, name: "360" },
] as const;

test.describe("acessibilidade e layout das telas públicas", () => {
  for (const vp of viewports) {
    test(`landing/login/registro/esqueci/redefinir/erros em ${vp.name}`, async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: "pt-BR",
      });
      const page = await context.newPage();

      const routes = [
        { url: "/", heading: /comanda|Comandê/i },
        { url: "/entrar", heading: /Entrar/i },
        { url: "/criar-conta", heading: /Criar conta/i },
        { url: "/esqueci-senha", heading: /Esqueci a senha|Recuperar/i },
        { url: "/redefinir-senha?token=token-de-teste", heading: /Nova senha|Redefinir senha/i },
        { url: "/403", heading: /Sem permissão/i },
        { url: "/404", heading: /não encontrada/i },
        { url: "/429", heading: /Muitas tentativas/i },
        { url: "/500", heading: /Algo deu errado/i },
      ];

      for (const route of routes) {
        await page.goto(route.url);
        await expect(page.locator("body")).toContainText(route.heading);
        await expectNoHorizontalOverflow(page);
        await runAxe(page, `${route.url} ${vp.name}`);
      }

      await context.close();
    });
  }
});

test.describe("acessibilidade e layout do fluxo do cliente", () => {
  for (const vp of viewports) {
    test(`cardápio, bottom sheet, carrinho e acompanhamento em ${vp.name}`, async ({
      browser,
      baseURL,
    }) => {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: "pt-BR",
      });
      const page = await context.newPage();

      // pega mesa demo via API
      const demoLogin = await context.request.post(`${baseURL}/api/auth/login`, {
        data: { email: "demo@comande.local", password: "comande123" },
      });
      expect(demoLogin.ok()).toBeTruthy();
      const tablesRes = await context.request.get(`${baseURL}/api/tables`);
      const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
      const mesa = tables.find((t) => t.name === "Mesa 01") ?? tables[0]!;

      // cardápio do cliente
      await page.goto(`/c/cantina-do-largo/m/${mesa.code}`);
      await expect(page.getByRole("heading", { name: "Cantina do Largo" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await runAxe(page, `cardapio cliente ${vp.name}`);

      // bottom sheet do item
      await page.getByRole("heading", { name: "Pão com picanha" }).click();
      await expect(page.getByRole("dialog", { name: /Pão com picanha/i })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await runAxe(page, `bottom sheet item ${vp.name}`);
      await page.getByRole("button", { name: /Adicionar/ }).click();

      // carrinho
      await expect(page.getByRole("dialog", { name: "Seu pedido" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await runAxe(page, `carrinho ${vp.name}`);

      // finalizar e acompanhamento
      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByRole("dialog", { name: "Finalizar pedido" })).toBeVisible();
      await page.getByRole("button", { name: "Enviar pedido" }).click();
      await page.waitForURL(/\/c\/cantina-do-largo\/pedido\//);
      await expect(page.getByText("A casa recebeu seu pedido.")).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await runAxe(page, `acompanhamento ${vp.name}`);

      await context.close();
    });
  }
});

test.describe("acessibilidade e layout do painel autenticado", () => {
  for (const vp of viewports) {
    test(`painel, cardápio, mesas, imprimir, relatórios, configurações em ${vp.name}`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: "pt-BR",
      });
      const page = await context.newPage();
      await loginAsDemo(page);

      const checks = [
        { link: null, url: "/painel", heading: "Pedidos", name: "painel de pedidos" },
        { link: "Cardápio", url: null, heading: "Editor do cardápio", name: "editor de cardápio" },
        { link: "Mesas e QR", url: null, heading: "Mesas e QR", name: "mesas" },
        { link: "Relatórios", url: null, heading: "Resumo do período", name: "relatórios" },
        { link: "Configurações", url: null, heading: "Sua casa", name: "configurações" },
      ] as const;

      for (const c of checks) {
        if (c.url) await page.goto(c.url);
        else await page.getByRole("link", { name: c.link! }).click();
        await expect(page.getByRole("heading", { name: c.heading })).toBeVisible();
        await expectNoHorizontalOverflow(page);
        await runAxe(page, `${c.name} ${vp.name}`);
      }

      // imprimir QRs
      await page.goto("/painel/mesas/imprimir");
      await expect(page.getByText("Imprimir QRs").first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await runAxe(page, `imprimir qrs ${vp.name}`);

      await context.close();
    });
  }
});

test("onboarding acessível sem overflow em 1440/768/360", async ({ browser }) => {
  for (const vp of viewports) {
    const unique = Date.now() + Math.random();
    const email = `onb-${unique}@teste.local`;
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: "pt-BR",
    });
    const page = await context.newPage();
    await page.goto("/criar-conta");
    await page.getByLabel("Seu nome").fill("Dono");
    await page.getByLabel("Nome da casa").fill("Casa Onb");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill("segredo123");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await page.waitForURL(/\/painel\/comecar/);
    await expect(page.getByRole("heading", { name: "Prepare sua casa" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await runAxe(page, `onboarding ${vp.name}`);
    await context.close();
  }
});
