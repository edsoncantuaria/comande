import { test, expect } from "@playwright/test";
import { expectNoHorizontalOverflow, loginAsDemo, runAxe } from "./helpers";

test("ciclo completo de pagamento: balcão, integral, metade, parcelado, recibo, conta da mesa e relatórios", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await loginAsDemo(page);
  await expect(page.getByRole("heading", { name: "Pedidos" })).toBeVisible();

  // 1. Criar pedido de balcão pela UI e pagar integral
  await page.getByRole("button", { name: "Novo pedido" }).click();
  const counterDialog = page.getByRole("dialog", { name: "Novo pedido" });
  await expect(counterDialog).toBeVisible();
  await runAxe(page, "CounterOrderSheet 1440");
  await counterDialog.getByLabel("Cliente (opcional)").fill("Ana Balcão");
  await counterDialog.getByLabel("Buscar no cardápio").fill("Pudim");
  await counterDialog.getByRole("button", { name: "Adicionar Pudim de leite" }).click();
  await counterDialog.getByRole("button", { name: "Lançar pedido" }).click();
  await expect(counterDialog).not.toBeVisible();

  const card1 = page.locator("article", { hasText: "Ana Balcão" }).first();
  await expect(card1).toBeVisible();
  await card1.getByRole("button", { name: "Receber" }).click();
  const payDialog = page.getByRole("dialog", { name: /Receber/i });
  await expect(payDialog).toBeVisible();
  await runAxe(page, "PaymentSheet 1440");
  await expectNoHorizontalOverflow(page);
  await payDialog.getByRole("button", { name: "Registrar pagamento" }).click();
  await expect(payDialog.getByText("Pago", { exact: true }).first()).toBeVisible();
  await payDialog.getByRole("button", { name: "Fechar" }).click();
  await expect(card1.getByText("Pago", { exact: true })).toBeVisible();

  // 2. Outro pedido -> metade -> pagar o resto
  await page.getByRole("button", { name: "Novo pedido" }).click();
  await counterDialog.getByLabel("Cliente (opcional)").fill("Bruno Metade");
  await counterDialog.getByLabel("Buscar no cardápio").fill("Brownie");
  await counterDialog.getByRole("button", { name: "Adicionar Brownie" }).click();
  await counterDialog.getByRole("button", { name: "Lançar pedido" }).click();
  await expect(counterDialog).not.toBeVisible();

  const card2 = page.locator("article", { hasText: "Bruno Metade" }).first();
  await card2.getByRole("button", { name: "Receber" }).click();
  await payDialog.getByRole("button", { name: "Metade" }).click();
  await payDialog.getByRole("button", { name: "Dinheiro" }).click();
  await payDialog.getByRole("button", { name: "Registrar pagamento" }).click();
  await expect(payDialog.getByText("R$ 5,50").first()).toBeVisible();
  await payDialog.getByRole("button", { name: "Integral" }).click();
  await payDialog.getByRole("button", { name: "Registrar pagamento" }).click();
  await expect(payDialog.getByText("R$ 0,00")).toBeVisible();
  await payDialog.getByRole("button", { name: "Fechar" }).click();

  // 3. Outro pedido -> parcelado 3x -> dar baixa na 2ª parcela -> ver recibo
  await page.getByRole("button", { name: "Novo pedido" }).click();
  await counterDialog.getByLabel("Cliente (opcional)").fill("Clara Parcela");
  await counterDialog.getByLabel("Buscar no cardápio").fill("Batata");
  await counterDialog.getByRole("button", { name: "Adicionar Batata rústica" }).click();
  await counterDialog.getByRole("button", { name: "Lançar pedido" }).click();
  await expect(counterDialog).not.toBeVisible();

  const card3 = page.locator("article", { hasText: "Clara Parcela" }).first();
  await card3.getByRole("button", { name: "Receber" }).click();
  await payDialog.getByRole("button", { name: "Parcelado" }).click();
  await payDialog.getByLabel("Parcelas (2–12)").fill("3");
  await payDialog.getByRole("button", { name: "Registrar pagamento" }).click();
  await expect(payDialog.getByText("Parcela 2/3")).toBeVisible();
  await payDialog.getByRole("button", { name: "Dar baixa" }).first().click();
  await expect(page.getByText("Baixa registrada.")).toBeVisible();
  await payDialog.getByRole("button", { name: "Ver recibo" }).first().click();
  const receiptDialog = page.getByRole("dialog", { name: /Recibo RCB-/i });
  await expect(receiptDialog).toBeVisible();
  await runAxe(page, "ReceiptModal 1440");
  await receiptDialog.getByRole("button", { name: "Fechar" }).first().click();
  await payDialog.getByRole("button", { name: "Fechar" }).click();

  // 4. Conta da mesa (cria pedido na Mesa 01 via API pública e abre em Mesas)
  const tablesRes = await context.request.get(`${baseURL}/api/tables`);
  const tables = (await tablesRes.json()).tables as Array<{ code: string; name: string }>;
  const mesa1 = tables.find((t) => t.name === "Mesa 01") ?? tables[0]!;
  const pubMenuRes = await context.request.get(
    `${baseURL}/api/public/c/cantina-do-largo/m/${mesa1.code}`,
  );
  const pubMenu = (await pubMenuRes.json()) as {
    categories: Array<{ items: Array<{ id: number; name: string; optionGroups: unknown[] }> }>;
  };
  const simpleItem = pubMenu.categories
    .flatMap((c) => c.items)
    .find((i) => i.optionGroups.length === 0)!;
  const tableOrder = await context.request.post(
    `${baseURL}/api/public/c/cantina-do-largo/m/${mesa1.code}/orders`,
    { data: { customerName: "Mesa Teste", items: [{ menuItemId: simpleItem.id, quantity: 1 }] } },
  );
  expect(tableOrder.ok()).toBeTruthy();

  await page.getByRole("link", { name: "Mesas" }).click();
  await expect(page.getByRole("heading", { name: "Mesas e QR" })).toBeVisible();
  const mesaCard = page.locator("article", { hasText: mesa1.name }).first();
  await expect(mesaCard.getByText(/Em aberto:/)).toBeVisible();
  await mesaCard.getByRole("button", { name: "Ver conta" }).click();
  const contaDialog = page.getByRole("dialog", { name: new RegExp(`Conta · ${mesa1.name}`) });
  await expect(contaDialog).toBeVisible();
  await runAxe(page, "TableAccountModal 1440");
  await contaDialog.getByRole("button", { name: "Fechar" }).first().click();

  // 5. Relatórios com recebido, a receber e parcelas a vencer
  await page.getByRole("link", { name: "Relatórios" }).click();
  await expect(page.getByText("Recebido no período")).toBeVisible();
  await expect(page.getByText("A receber")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Parcelas a vencer" })).toBeVisible();
  await expect(page.getByText("Clara Parcela")).toBeVisible();
  await runAxe(page, "ReportsPage 1440");
  await expectNoHorizontalOverflow(page);

  // 6. Mobile 390 sem overflow horizontal
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/painel");
  await expect(page.getByRole("heading", { name: "Pedidos" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.goto("/painel/relatorios");
  await expect(page.getByText("Recebido no período")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  expect(consoleErrors, `Erros de console: ${consoleErrors.join("; ")}`).toEqual([]);
  await context.close();
});
