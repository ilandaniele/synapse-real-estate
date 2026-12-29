import { expect, test } from "@playwright/test";
import { URLS } from "../playwright.config";

test("cada sitio ofrece un ícono PNG para la pantalla de inicio del iPhone", async ({ page, request }) => {
  for (const path of ["/", "/unidades/villa-6", "/synapse"]) {
    await page.goto(`${URLS.SHOWROOM}${path}`);
    const href = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
    const icon = await request.get(new URL(href!, URLS.SHOWROOM).href);
    expect(icon.status()).toBe(200);
    expect(icon.headers()["content-type"]).toBe("image/png");
  }
});
