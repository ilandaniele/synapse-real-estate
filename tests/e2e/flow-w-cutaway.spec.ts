import { expect, test } from "@playwright/test";
import { waitForMasterplan } from "./helpers";

test.describe("Flujo W — vista sin techo de una villa", () => {
  test("el visitante quita el techo, ve las superficies y la vista se reinicia al cambiar de villa", async ({ page }) => {
    await page.goto("/masterplan");
    const canvas = await waitForMasterplan(page);
    await page.getByTestId("masterplan-unit-V6").click();

    const card = page.getByTestId("unit-card");
    const toggle = card.getByTestId("unit-card-cutaway");
    const specs = card.getByTestId("unit-card-specs");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(specs).not.toContainText("Total construido");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(canvas).not.toHaveAttribute("data-cutaway-unit", "");
    await expect(specs).toContainText("Terraza");
    await expect(specs).toContainText("Total construido");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(canvas).toHaveAttribute("data-cutaway-unit", "");

    await toggle.click();
    await page.getByTestId("masterplan-unit-V5").click();
    await expect(card).toContainText("Villa 5");
    await expect(card.getByTestId("unit-card-cutaway")).toHaveAttribute("aria-pressed", "false");
    await expect(canvas).toHaveAttribute("data-cutaway-unit", "");
  });
});
