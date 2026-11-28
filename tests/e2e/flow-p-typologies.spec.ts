import { expect, test } from "@playwright/test";

test.describe("Flujo P — tarjetas de tipología", () => {
  test("una tarjeta resume la tipología y filtra la grilla de unidades", async ({ page }) => {
    await page.goto("/unidades");
    const cards = page.getByTestId("typology-card");
    await expect(cards.filter({ hasText: "Villa 3D" })).toHaveCount(1);
    const villa4 = cards.filter({ hasText: "Villa 4D" });
    await expect(villa4).toContainText(/\d+ m² – \d+ m²/);
    await expect(villa4).toContainText("Desde");

    await villa4.click();
    await expect(villa4).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("unit-row-V6")).toBeVisible();
    await expect(page.getByTestId("unit-row-V1")).toHaveCount(0);

    await villa4.click();
    await expect(villa4).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("unit-row-V1")).toBeVisible();
  });
});
