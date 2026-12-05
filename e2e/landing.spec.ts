import { test, expect } from "@playwright/test";

test("landing: SEO, links e assinatura respeitam reduced-motion", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Comandê/);

  const description = page.locator('meta[name="description"]');
  await expect(description).toHaveAttribute("content", /cardápio digital/i);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Comandê/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /og\.png/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /comande/);

  // assinatura anima sem reduced-motion
  const signature = page.locator('[data-signature="ticket"]');
  await expect(signature).toBeVisible();
  await expect(signature).toHaveAttribute("data-animated", "true");

  // CTAs principais resolvem
  const cta = page.getByRole("link", { name: "Criar minha conta" }).first();
  await expect(cta).toHaveAttribute("href", "/criar-conta");
  const edson = page.getByRole("link", { name: /Falar com o Edson|Pedir orçamento/ }).first();
  await expect(edson).toHaveAttribute("href", "https://edsondev.com.br");

  const heroResp = await request.get("/");
  expect(heroResp.ok()).toBeTruthy();
});

test("landing: com reduced-motion nada anima", async ({ browser }) => {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await page.goto("/");

  const signature = page.locator('[data-signature="ticket"]');
  await expect(signature).toHaveAttribute("data-animated", "false");
  await expect(signature).not.toHaveClass(/signature-on/);

  // sem animação/transição na assinatura
  const transition = await signature.evaluate((el) => {
    const t = getComputedStyle(el.querySelector(".signature-ticket")!);
    return { transitionDuration: t.transitionDuration, animationName: t.animationName };
  });
  expect(
    transition.transitionDuration === "0s" ||
      transition.transitionDuration === "0.001s" ||
      transition.transitionDuration === "",
  ).toBeTruthy();

  await context.close();
});
