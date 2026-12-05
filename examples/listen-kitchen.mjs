#!/usr/bin/env node
/**
 * Ouve os pedidos da cozinha em tempo real pelo WebSocket do Comandê.
 *
 * Pré-requisito: servidor rodando e uma conta criada.
 *
 * Uso:
 *   EMAIL=voce@exemplo.com PASSWORD=sua-senha node examples/listen-kitchen.mjs
 *
 * O script faz login pela API, abre o WebSocket autenticado do estabelecimento
 * e imprime cada evento recebido (pedido.criado / pedido.atualizado).
 */

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const email = process.env.EMAIL;
const password = process.env.PASSWORD;

if (!email || !password) {
  console.error("Informe EMAIL e PASSWORD do dono da casa.");
  console.error(
    "Exemplo: EMAIL=demo@comande.local PASSWORD=comande123 node examples/listen-kitchen.mjs",
  );
  process.exit(1);
}

async function main() {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseUrl },
    body: JSON.stringify({ email, password }),
  });
  const loginData = await loginRes.json().catch(() => ({}));
  if (!loginRes.ok) {
    console.error("Falha no login:", loginRes.status, loginData.message ?? "");
    process.exit(1);
  }

  const setCookie = loginRes.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  if (!cookie) throw new Error("Sessão não recebida no login.");

  const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  const me = await meRes.json();
  const est = me.establishment;
  if (!est) throw new Error("Conta sem estabelecimento.");

  const wsUrl = baseUrl.replace(/^http/, "ws") + `/ws/panel?establishmentId=${est.id}`;
  console.log(`Conectando à cozinha de "${est.name}"...`);
  console.log(`WebSocket: ${wsUrl}`);
  console.log("Aguardando pedidos (Ctrl+C para sair).\n");

  const ws = new WebSocket(wsUrl, { headers: { cookie } });
  ws.addEventListener("open", () => console.log("Conectado. Eventos vão aparecer abaixo:\n"));
  ws.addEventListener("message", (ev) => {
    try {
      const msg = JSON.parse(String(ev.data));
      const at = new Date().toISOString();
      if (msg.type === "pedido.criado" || msg.type === "pedido.atualizado") {
        const o = msg.order;
        console.log(`[${at}] ${msg.type}`);
        console.log(
          `  pedido #${o.dailyNumber}  status=${o.status}  total=${(o.totalCents / 100).toFixed(2)} BRL`,
        );
        if (o.tableName) console.log(`  mesa: ${o.tableName}`);
        for (const item of o.items ?? []) {
          console.log(`  - ${item.quantity}x ${item.name}`);
        }
        console.log("");
      } else {
        console.log(`[${at}] evento:`, msg.type ?? msg);
      }
    } catch {
      console.log("mensagem:", String(ev.data));
    }
  });
  ws.addEventListener("close", () => {
    console.log("Conexão encerrada.");
    process.exit(0);
  });
  ws.addEventListener("error", (err) => {
    console.error("Erro no WebSocket:", err.message ?? err);
    process.exit(1);
  });
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
