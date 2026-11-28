import { expect, test } from "@playwright/test";
import { waitForMasterplan } from "./helpers";

test.describe("Flujo X — vista desde el balcón", () => {
  test("el visitante se asoma al balcón de una villa y la vista sin techo la reemplaza", async ({ page }) => {
    await page.goto("/masterplan");
    const canvas = await waitForMasterplan(page);
    await page.getByTestId("masterplan-unit-V6").click();

    const card = page.getByTestId("unit-card");
    const balcony = card.getByTestId("unit-card-balcony");
    const cutaway = card.getByTestId("unit-card-cutaway");
    await expect(balcony).toHaveAttribute("aria-pressed", "false");

    await balcony.click();
    await expect(balcony).toHaveAttribute("aria-pressed", "true");
    await expect(canvas).not.toHaveAttribute("data-balcony-unit", "");

    await cutaway.click();
    await expect(cutaway).toHaveAttribute("aria-pressed", "true");
    await expect(balcony).toHaveAttribute("aria-pressed", "false");
    await expect(canvas).toHaveAttribute("data-balcony-unit", "");

    await balcony.click();
    await balcony.click();
    await expect(balcony).toHaveAttribute("aria-pressed", "false");
    await expect(canvas).toHaveAttribute("data-balcony-unit", "");
    await expect(canvas).toHaveAttribute("data-cutaway-unit", "");
  });
});
