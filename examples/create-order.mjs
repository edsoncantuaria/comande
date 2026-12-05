#!/usr/bin/env node
/**
 * Cria um pedido real pela API pública do Comandê.
 *
 * Pré-requisito: servidor rodando com seed (`COMANDE_SEED=1 npm run dev`).
 *
 * Uso:
 *   node examples/create-order.mjs
 *   BASE_URL=http://127.0.0.1:3000 SLUG=cantina-do-largo TABLE_CODE=... node examples/create-order.mjs
 */

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const slug = process.env.SLUG ?? "cantina-do-largo";
const tableCode = process.env.TABLE_CODE ?? "";

async function main() {
  const menuUrl = `${baseUrl}/api/public/c/${encodeURIComponent(slug)}`;
  const menuRes = await fetch(menuUrl);
  if (!menuRes.ok) {
    throw new Error(
      `Falha ao ler cardápio (${menuRes.status}). O servidor está rodando com COMANDE_SEED=1?`,
    );
  }
  const menu = await menuRes.json();
  const firstItem = menu.categories?.[0]?.items?.find((i) => i.available);
  if (!firstItem) throw new Error("Nenhum item disponível no cardápio de exemplo.");

  // Descobre o código da mesa pelo seed: o seed cria mesas; sem código, usa o endpoint público direto
  // pedindo sem mesa (não suportado) — então exigimos TABLE_CODE.
  const code = tableCode;
  if (!code) {
    console.log("Cardápio carregado:", menu.establishment.name);
    console.log("Primeiro item:", firstItem.name, `(id ${firstItem.id})`);
    console.log("");
    console.log("Para criar um pedido de mesa, informe o código da mesa:");
    console.log("  TABLE_CODE=<codigo-da-mesa> node examples/create-order.mjs");
    console.log("");
    console.log("O código da mesa aparece em Mesas e QR no painel (ou no banco seed).");
    process.exit(0);
  }

  const orderBody = {
    customerName: "Cliente Exemplo",
    note: "Sem cebola",
    items: [
      {
        menuItemId: firstItem.id,
        quantity: 1,
        note: "",
        selectedOptionIds: [],
      },
    ],
  };

  const res = await fetch(
    `${baseUrl}/api/public/c/${encodeURIComponent(slug)}/m/${encodeURIComponent(code)}/orders`,
    {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseUrl },
      body: JSON.stringify(orderBody),
    },
  );
  const data = await res.json();
  if (!res.ok) {
    console.error("Erro da API:", res.status, data);
    process.exit(1);
  }

  console.log("Pedido criado:");
  console.log("  número:", data.order.dailyNumber);
  console.log("  status:", data.order.status);
  console.log("  total:", (data.order.totalCents / 100).toFixed(2), "BRL");
  console.log("  token público:", data.order.publicToken);
  console.log("");
  console.log("Acompanhe em:");
  console.log(`  ${baseUrl}/c/${slug}/pedido/${data.order.publicToken}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
