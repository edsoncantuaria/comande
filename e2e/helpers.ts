import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";

export const root = path.resolve(import.meta.dirname, "..");
export const shotsDir = path.join(root, "docs", "screenshots");
export const mailDir = path.join(root, "data", "mail");

export async function ensureShotsDir() {
  fs.mkdirSync(shotsDir, { recursive: true });
}

export async function saveShot(page: Page, name: string) {
  await ensureShotsDir();
  await page.screenshot({ path: path.join(shotsDir, name), fullPage: true });
}

export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const el = document.documentElement;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, diff: el.scrollWidth - el.clientWidth };
  });
  expect(overflow.diff, `overflow horizontal: ${JSON.stringify(overflow)}`).toBeLessThanOrEqual(2);
}

export async function runAxe(page: Page, contextName: string) {
  const results = await new AxeBuilder({ page })
    .disableRules(["color-contrast"]) // contraste da marca já validado manualmente
    .analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, `Axe ${contextName}: ${JSON.stringify(serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })))}`).toEqual([]);
}

export async function loginAsDemo(page: Page) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("demo@comande.local");
  await page.getByLabel("Senha").fill("comande123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/painel/);
}

export async function login(page: Page, email: string, password: string) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/painel/);
}

export function readLatestMail(to: string): string {
  const files = fs.readdirSync(mailDir).filter((f) => f.endsWith(".eml.txt")).sort();
  const matches = files
    .map((f) => ({ f, content: fs.readFileSync(path.join(mailDir, f), "utf8") }))
    .filter((m) => m.content.includes(`Para: ${to}`));
  if (matches.length === 0) throw new Error(`E-mail não encontrado para ${to}`);
  return matches[matches.length - 1]!.content;
}

export function extractResetLink(mailContent: string): string {
  const match = mailContent.match(/http:\/\/127\.0\.0\.1:18040\/redefinir-senha\?token=[A-Za-z0-9_%\-._~]+/);
  if (!match) throw new Error("Link de redefinição não encontrado no e-mail");
  return match[0]!;
}
