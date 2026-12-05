import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { login, readLatestMail, extractResetLink } from "./helpers";

test("cadastro, onboarding, item com opção e foto, esconder item e cliente não vê", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const unique = Date.now();
  const email = `fluxo-${unique}@teste.local`;
  const slug = `fluxo-${unique}`;

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();

  // cadastro
  await page.goto("/criar-conta");
  await page.getByLabel("Seu nome").fill("Dona Fluxo");
  await page.getByLabel("Nome da casa").fill("Casa Fluxo");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("segredo123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(/\/painel\/comecar/);

  // onboarding
  await expect(page.getByRole("heading", { name: "Prepare sua casa" })).toBeVisible();
  await page.getByLabel("Nome da casa").fill("Casa Fluxo");
  await page.getByLabel("Endereço do cardápio").fill(slug);
  await page.getByLabel("Cidade").fill("São Paulo");
  await page.getByLabel("Quantas mesas?").fill("2");
  const exemplo = page.getByLabel("Carregar cardápio de exemplo");
  if (await exemplo.isChecked()) await exemplo.uncheck();
  await page.getByLabel("Nome da primeira categoria").fill("Lanches");
  await page.getByRole("button", { name: "Abrir meu painel" }).click();
  await page.waitForURL(/\/painel$/);

  // criar item
  await page.getByRole("link", { name: "Cardápio" }).click();
  await expect(page.getByRole("heading", { name: "Editor do cardápio" })).toBeVisible();
  await page.getByRole("button", { name: "Adicionar item" }).first().click();
  await expect(page.getByText("Novo item")).toBeVisible();

  // editar item com foto
  await page.getByRole("button", { name: "Editar" }).first().click();
  await expect(page.getByRole("dialog", { name: /Editar Novo item/i })).toBeVisible();
  await page.getByLabel("Nome").fill("X-Teste");
  await page.getByLabel("Preço (R$)").fill("19,90");
  await page.getByLabel("Descrição").fill("Item de teste com foto");

  // foto pequena válida
  const pngPath = path.join(process.cwd(), "data", `tmp-${unique}.png`);
  fs.mkdirSync(path.dirname(pngPath), { recursive: true });
  // PNG mínimo válido 1x1 vermelho
  const png = Buffer.from([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0,
    0, 0, 144, 119, 83, 222, 0, 0, 0, 12, 73, 68, 65, 84, 8, 215, 99, 248, 207, 192, 0, 0, 3, 1, 1,
    0, 229, 39, 222, 252, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
  ]);
  fs.writeFileSync(pngPath, png);
  await page.getByLabel("Foto (JPG, PNG ou WebP, até 1 MB)").setInputFiles(pngPath);
  await page.getByRole("button", { name: "Salvar item" }).click();
  await expect(page.getByText("Item salvo.")).toBeVisible();

  // adicionar opção via API (UI fecha modal a cada operação de grupo/opção) e manter fluxo confiável
  const me = await context.request.get(`${baseURL}/api/auth/me`);
  expect(me.ok()).toBeTruthy();
  const menu = await context.request.get(`${baseURL}/api/menu`);
  const menuJson = (await menu.json()) as {
    categories: Array<{ id: number; items: Array<{ id: number; name: string }> }>;
  };
  const itemId = menuJson.categories[0]!.items.find((i) => i.name === "X-Teste")!.id;
  const groupRes = await context.request.post(`${baseURL}/api/items/${itemId}/option-groups`, {
    data: { name: "Tamanho", kind: "unica", minChoices: 1, maxChoices: 1 },
  });
  expect(groupRes.ok()).toBeTruthy();
  const groupId = (await groupRes.json()).optionGroup.id;
  const optRes = await context.request.post(`${baseURL}/api/option-groups/${groupId}/options`, {
    data: { name: "Normal", priceCents: 0 },
  });
  expect(optRes.ok()).toBeTruthy();

  // recarrega e confere item
  await page.reload();
  await expect(page.getByText("X-Teste")).toBeVisible();

  // esconder item
  await page.getByRole("button", { name: "Esconder" }).first().click();
  await expect(page.getByText("Escondido")).toBeVisible();

  // cliente não vê item escondido
  const tables = await context.request.get(`${baseURL}/api/tables`);
  const tablesJson = (await tables.json()) as { tables: Array<{ code: string; name: string }> };
  const mesa = tablesJson.tables[0]!;
  const client = await browser.newContext({
    viewport: { width: 360, height: 800 },
    locale: "pt-BR",
  });
  const clientPage = await client.newPage();
  await clientPage.goto(`/c/${slug}/m/${mesa.code}`);
  await expect(clientPage.getByRole("heading", { name: "Casa Fluxo" })).toBeVisible();
  await expect(clientPage.getByText("X-Teste")).toHaveCount(0);

  fs.unlinkSync(pngPath);
  await client.close();
  await context.close();
});

test("recuperação de senha lendo o link do transporte de log", async ({ browser }) => {
  const unique = Date.now();
  const email = `senha-${unique}@teste.local`;
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();

  // cria conta
  await page.goto("/criar-conta");
  await page.getByLabel("Seu nome").fill("Dona Senha");
  await page.getByLabel("Nome da casa").fill("Casa Senha");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("segredo123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(/\/painel\/comecar/);

  // pede recuperação
  await page.goto("/esqueci-senha");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText("Se o e-mail estiver cadastrado")).toBeVisible();

  // lê e-mail no transporte de log
  const mail = readLatestMail(email);
  const link = extractResetLink(mail);

  // redefine
  await page.goto(link);
  await page.getByLabel("Nova senha").fill("nova-senha-123");
  await page.getByLabel("Confirmar senha").fill("nova-senha-123");
  await page.getByRole("button", { name: "Redefinir senha" }).click();
  await expect(page.getByText("Senha redefinida")).toBeVisible();

  // login com nova senha funciona
  await login(page, email, "nova-senha-123");
  await expect(page.getByRole("heading", { name: "Pedidos" })).toBeVisible();

  await context.close();
});

test("casa fechada mostra aviso ao cliente", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();
  await login(page, "demo@comande.local", "comande123");

  try {
    // fecha a casa
    await page.getByRole("link", { name: "Configurações" }).click();
    await expect(page.getByRole("heading", { name: "Sua casa" })).toBeVisible();
    const checkbox = page.getByLabel("Casa aberta para receber pedidos");
    if (await checkbox.isChecked()) await checkbox.click();
    await page.getByRole("button", { name: "Salvar configurações" }).click();
    await expect(page.getByText("Configurações salvas.")).toBeVisible();

    // cliente vê aviso
    const tablesRes = await context.request.get(`${baseURL}/api/tables`);
    const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
    const mesa = tables.find((t) => t.name === "Mesa 01") ?? tables[0]!;
    const client = await browser.newContext({
      viewport: { width: 360, height: 800 },
      locale: "pt-BR",
    });
    const clientPage = await client.newPage();
    await clientPage.goto(`/c/cantina-do-largo/m/${mesa.code}`);
    await expect(clientPage.getByText("A casa está fechada no momento.")).toBeVisible();
    await client.close();

    // reabre pela UI
    if (!(await checkbox.isChecked())) await checkbox.click();
    await page.getByRole("button", { name: "Salvar configurações" }).click();
    await expect(page.getByText("Configurações salvas.")).toBeVisible();
  } finally {
    // garante reabertura mesmo se o teste falhar
    await context.request
      .patch(`${baseURL}/api/establishment`, {
        data: {
          name: "Cantina do Largo",
          slug: "cantina-do-largo",
          city: "São Paulo",
          whatsapp: "11999990000",
          isOpen: true,
          serviceFeePercent: 10,
          kdsAttentionMin: 10,
          kdsLateMin: 20,
        },
      })
      .catch(() => {});
    await context.close();
  }
});

test("cancelar pedido pelo modal do sistema (nunca diálogo nativo)", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();
  let nativeDialogOpened = false;
  page.on("dialog", async (dialog) => {
    nativeDialogOpened = true;
    await dialog.dismiss();
  });

  await login(page, "demo@comande.local", "comande123");

  // cria pedido via API para ter o que cancelar
  const tablesRes = await context.request.get(`${baseURL}/api/tables`);
  const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
  const mesa = tables.find((t) => t.name === "Mesa 02") ?? tables[1] ?? tables[0]!;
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

  await page.goto("/painel");
  await expect(page.getByRole("heading", { name: "Pedidos" })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).first().click();

  // modal do sistema (alertdialog)
  const dialog = page.getByRole("alertdialog", { name: "Cancelar pedido" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Motivo do cancelamento")).toBeVisible();
  await dialog.getByLabel("Motivo do cancelamento").fill("Cliente desistiu");
  await dialog.getByRole("button", { name: "Cancelar pedido" }).click();

  await expect(dialog).not.toBeVisible();
  expect(nativeDialogOpened, "nenhum diálogo nativo deve abrir").toBe(false);

  await context.close();
});
