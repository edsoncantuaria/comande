import { chromium } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";

const root = process.cwd();
const outDir = path.join(root, "docs", "screenshots");
const assetsDir = path.join(root, "docs", "assets");
const port = 18431;
const baseURL = `http://127.0.0.1:${port}`;
const dbPath = path.join(root, "data", "screenshots.sqlite");

const FORBIDDEN = ["lorem ipsum", "undefined", "NaN", "[object Object]"];

async function waitForPort(portNum: number, timeoutMs: number): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await new Promise<boolean>((resolve) => {
      const s = net.createConnection(portNum, "127.0.0.1");
      s.once("connect", () => {
        s.destroy();
        resolve(true);
      });
      s.once("error", () => resolve(false));
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Servidor não subiu na porta ${portNum} em ${timeoutMs}ms`);
}

async function startServer(): Promise<ChildProcess> {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  try {
    fs.unlinkSync(dbPath);
  } catch {
    /* ignore */
  }
  const child = spawn("node", ["--import", "tsx", "src/server/main.ts"], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      COMANDE_DB_PATH: dbPath,
      COMANDE_BASE_URL: baseURL,
      COMANDE_MAIL_MODE: "log",
      COMANDE_SESSION_SECRET: "screenshots-secret",
      COMANDE_ORDER_COOLDOWN_SECONDS: "0",
      COMANDE_RATE_LIMIT: "1000",
      COMANDE_ORDER_RATE_LIMIT: "1000",
      COMANDE_RESET_DB: "1",
      COMANDE_SEED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (d) => process.stdout.write(String(d)));
  child.stderr?.on("data", (d) => process.stderr.write(String(d)));
  await waitForPort(port, 30000);
  // small settle time
  await new Promise((r) => setTimeout(r, 800));
  return child;
}

async function assertClean(page: import("@playwright/test").Page, name: string) {
  const text = await page.evaluate(() => document.body?.innerText ?? "");
  for (const bad of FORBIDDEN) {
    if (text.includes(bad)) {
      throw new Error(`Captura "${name}" contém texto proibido: ${bad}`);
    }
  }
}

async function snap(
  page: import("@playwright/test").Page,
  file: string,
  opts: { fullPage?: boolean } = {},
) {
  const dest = path.join(outDir, file);
  await page.screenshot({ path: dest, fullPage: opts.fullPage ?? false });
  await assertClean(page, file);
  console.log(`  ok ${path.relative(root, dest)}`);
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  const server = await startServer();
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ locale: "pt-BR", deviceScaleFactor: 2 });
  const page = await context.newPage();

  try {
    // Landing desktop / hero / og
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseURL}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800); // let signature animate settle for static shot
    await snap(page, "hero.png");
    await snap(page, "landing-1440.png");

    // OG 1280x640
    await page.setViewportSize({ width: 1280, height: 640 });
    await page.goto(`${baseURL}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await snap(page, "og.png");

    // Landing mobile/tablet
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(`${baseURL}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await snap(page, "landing-768.png");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseURL}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await snap(page, "landing-360.png");

    // Auth pages
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseURL}/entrar`, { waitUntil: "networkidle" });
    await snap(page, "login-1440.png");
    await page.goto(`${baseURL}/criar-conta`, { waitUntil: "networkidle" });
    await snap(page, "criar-conta-1440.png");

    // Login as demo
    await page.goto(`${baseURL}/entrar`, { waitUntil: "networkidle" });
    await page.getByLabel("E-mail").fill("demo@comande.local");
    await page.getByLabel("Senha").fill("comande123");
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL("**/painel**");
    await page.waitForTimeout(500);

    // Cria pedidos reais na demo para capturas de pagamento, recibo, conta da mesa e relatórios
    const tablesRes = await context.request.get(`${baseURL}/api/tables`);
    const tablesData = (await tablesRes.json()) as {
      tables: Array<{ code: string; name: string }>;
    };
    const mesa01 = tablesData.tables.find((t) => t.name === "Mesa 01") ?? tablesData.tables[0]!;
    const menuRes = await context.request.get(`${baseURL}/api/menu`);
    const menuData = (await menuRes.json()) as {
      categories: Array<{
        items: Array<{
          id: number;
          name: string;
          available: boolean;
          optionGroups: Array<{ minChoices: number; options: Array<{ id: number }> }>;
        }>;
      }>;
    };
    const allItems = menuData.categories.flatMap((c) => c.items).filter((i) => i.available);
    const picanha = allItems.find((i) => i.name.includes("picanha")) ?? allItems[0]!;
    const picanhaOpts = picanha.optionGroups.flatMap((g) =>
      g.minChoices > 0 && g.options[0] ? [g.options[0].id] : [],
    );
    const batata = allItems.find((i) => i.name.includes("Batata")) ?? allItems[1] ?? allItems[0]!;
    const mesaOrderRes = await context.request.post(
      `${baseURL}/api/public/c/cantina-do-largo/m/${mesa01.code}/orders`,
      {
        data: {
          customerName: "Mariana",
          items: [
            { menuItemId: picanha.id, quantity: 2, selectedOptionIds: picanhaOpts },
            { menuItemId: batata.id, quantity: 1, selectedOptionIds: [] },
          ],
        },
      },
    );
    const mesaOrder = (await mesaOrderRes.json()) as { order: { id: number } };
    await context.request.post(`${baseURL}/api/orders/${mesaOrder.order.id}/payments`, {
      data: { method: "pix", mode: "parcelado", installments: 3 },
    });

    // Panel pages
    await page.goto(`${baseURL}/painel`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await snap(page, "painel-pedidos-1440.png");

    // PaymentSheet aberto num pedido com pagamento parcial + Recibo
    await page.getByRole("button", { name: "Receber" }).first().click();
    await page.waitForTimeout(400);
    await snap(page, "pagamento-1440.png");
    await page.getByRole("button", { name: "Ver recibo" }).first().click();
    await page.waitForTimeout(400);
    await snap(page, "recibo-1440.png");

    await page.goto(`${baseURL}/painel/cardapio`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await snap(page, "editor-cardapio-1440.png");

    await page.goto(`${baseURL}/painel/mesas`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await snap(page, "mesas-qr-1440.png");

    // Conta da mesa aberta
    await page.getByRole("button", { name: "Ver conta" }).first().click();
    await page.waitForTimeout(400);
    await snap(page, "conta-mesa-1440.png");

    await page.goto(`${baseURL}/painel/relatorios`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await snap(page, "relatorios-1440.png");

    await page.goto(`${baseURL}/painel/configuracoes`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await snap(page, "configuracoes-1440.png");

    // KDS
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(`${baseURL}/cozinha`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await snap(page, "kds-1920.png");

    // Public menu (need table code from seed)
    // Read seed table code from API via page
    await page.setViewportSize({ width: 390, height: 844 });
    // Get the menu slug and a table code by navigating to mesas page and reading a link
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseURL}/painel/mesas`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);

    // Try to find a public menu link from tables page
    const menuLink = await page.evaluate(() => {
      const a = Array.from(document.querySelectorAll("a")).find((x) =>
        (x.getAttribute("href") || "").includes("/c/"),
      );
      return a?.getAttribute("href") ?? null;
    });

    if (menuLink) {
      const menuUrl = menuLink.startsWith("http") ? menuLink : `${baseURL}${menuLink}`;
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(menuUrl, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);
      await snap(page, "cardapio-cliente-360.png");
    } else {
      console.log("  aviso: link do cardápio público não encontrado na página de mesas");
    }

    // Preview GIF frames: capture landing demo interaction
    console.log("  gerando frames do GIF...");
    const framesDir = path.join(root, "data", "gif-frames");
    fs.mkdirSync(framesDir, { recursive: true });
    await page.setViewportSize({ width: 960, height: 720 });
    await page.goto(`${baseURL}/#demo`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    for (let i = 0; i < 6; i++) {
      await page.screenshot({
        path: path.join(framesDir, `frame-${String(i).padStart(2, "0")}.png`),
      });
      await page.waitForTimeout(250);
    }
    // interact
    const montar = page.getByRole("button", { name: "Montar pedido" });
    if (await montar.isVisible().catch(() => false)) {
      await montar.click();
      await page.waitForTimeout(400);
      for (let i = 6; i < 10; i++) {
        await page.screenshot({
          path: path.join(framesDir, `frame-${String(i).padStart(2, "0")}.png`),
        });
        await page.waitForTimeout(250);
      }
      const enviar = page.getByRole("button", { name: "Enviar pedido" });
      if (await enviar.isVisible().catch(() => false)) {
        await enviar.click();
        await page.waitForTimeout(400);
        for (let i = 10; i < 16; i++) {
          await page.screenshot({
            path: path.join(framesDir, `frame-${String(i).padStart(2, "0")}.png`),
          });
          await page.waitForTimeout(250);
        }
      }
    }

    // Convert frames to gif with ffmpeg
    const gifPath = path.join(assetsDir, "preview.gif");
    const palette = path.join(framesDir, "palette.png");
    const ffmpeg = "/usr/bin/ffmpeg";
    if (fs.existsSync(ffmpeg)) {
      await run(ffmpeg, [
        "-y",
        "-framerate",
        "4",
        "-i",
        path.join(framesDir, "frame-%02d.png"),
        "-vf",
        "fps=8,scale=960:-1:flags=lanczos,palettegen=stats_mode=diff",
        palette,
      ]);
      await run(ffmpeg, [
        "-y",
        "-framerate",
        "4",
        "-i",
        path.join(framesDir, "frame-%02d.png"),
        "-i",
        palette,
        "-lavfi",
        "fps=8,scale=960:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
        "-loop",
        "0",
        gifPath,
      ]);
      const size = fs.statSync(gifPath).size;
      console.log(`  ok ${path.relative(root, gifPath)} (${Math.round(size / 1024)} KB)`);
      if (size > 8 * 1024 * 1024) throw new Error("preview.gif acima de 8 MB");
    } else {
      console.log("  aviso: ffmpeg não encontrado em /usr/bin/ffmpeg; GIF não gerado");
    }

    console.log("Capturas concluídas.");
  } finally {
    await context.close();
    await browser.close();
    server.kill("SIGTERM");
  }
}

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stderr?.on("data", (d) => (err += String(d)));
    p.on("error", reject);
    p.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} saiu com código ${code}: ${err.slice(-500)}`));
    });
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
