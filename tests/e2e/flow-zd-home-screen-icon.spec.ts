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

test("el ícono abre el sitio normal, con su nombre y en cualquier posición", async ({ page, request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  await page.goto(manifest.start_url);
  expect(manifest.name).toBe(await page.title());
  expect(manifest.display).toBe("standalone");
  expect(manifest.orientation).toBeUndefined();
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-kiosk", "true");

  const synapse = await (await request.get("/manifest.webmanifest", { headers: { host: "www.localhost" } })).json();
  expect(synapse.name).toBe("Synapse Real Estate");
});

test("el panel tiene su ícono de pestaña", async ({ page, request }) => {
  await page.goto(`${URLS.ADMIN}/login`);
  const href = await page.locator('link[rel="icon"]').getAttribute("href");
  const icon = await request.get(new URL(href!, URLS.ADMIN).href);
  expect(icon.status()).toBe(200);
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");
});
