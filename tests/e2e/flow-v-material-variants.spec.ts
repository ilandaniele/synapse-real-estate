import { expect, test } from "@playwright/test";
import { waitForPanorama } from "./helpers";

test.describe("Flujo V — comparar materiales de una estancia", () => {
  test("el visitante alterna el piso del living y la elección se reinicia al cambiar de estancia", async ({ page }) => {
    await page.goto("/tour/villa-6?scene=living");
    await waitForPanorama(page, "living");

    const variants = page.getByTestId("tour-variants");
    const original = variants.getByTestId("tour-variant-original");
    const porcelain = variants.getByRole("button", { name: "Porcelanato" });
    await expect(original).toHaveAttribute("aria-pressed", "true");

    const porcelainMedia = page.waitForRequest(/living-porcelanato/);
    await porcelain.click();
    await porcelainMedia;
    await expect(porcelain).toHaveAttribute("aria-pressed", "true");
    await waitForPanorama(page, "living");

    await original.click();
    await expect(original).toHaveAttribute("aria-pressed", "true");

    await porcelain.click();
    await page.getByTestId("scene-thumb-cocina").click();
    await waitForPanorama(page, "cocina");
    await expect(page.getByTestId("tour-variants")).toHaveCount(0);

    await page.getByTestId("scene-thumb-living").click();
    await waitForPanorama(page, "living");
    await expect(page.getByTestId("tour-variant-original")).toHaveAttribute("aria-pressed", "true");
  });

  test("quien navega en inglés ve el material traducido", async ({ browser }) => {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, locale: "en-US" });
    const page = await context.newPage();
    await page.goto("/tour/villa-6?scene=living");
    await waitForPanorama(page, "living");
    await expect(page.getByTestId("tour-variants").getByRole("button", { name: "Porcelain tile" })).toBeVisible();
    await context.close();
  });

  test("las variantes no aparecen como estancias propias del recorrido", async ({ page }) => {
    await page.goto("/tour/villa-6?scene=living");
    await waitForPanorama(page, "living");
    await expect(page.getByTestId("scene-thumb-living-porcelanato")).toHaveCount(0);
  });
});
