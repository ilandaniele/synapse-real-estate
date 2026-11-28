import { expect, test } from "@playwright/test";
import { waitForMasterplan } from "./helpers";

test.describe("Flujo R — hora del día en el masterplan", () => {
  test("el visitante pasa a la noche con el slider y lo ajusta con el teclado", async ({ page }) => {
    await page.goto("/masterplan");
    const canvas = await waitForMasterplan(page);
    const slider = page.getByTestId("time-of-day");
    const value = page.getByTestId("time-of-day-value");

    await expect(canvas).toHaveAttribute("data-night", "false");
    await expect(value).toHaveText("11:00");

    await slider.fill("21");
    await expect(canvas).toHaveAttribute("data-hour", "21");
    await expect(canvas).toHaveAttribute("data-night", "true");
    await expect(value).toHaveText("21:00");
    await expect(slider).toHaveAttribute("aria-valuetext", "21:00");

    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(value).toHaveText("19:00");
    await expect(canvas).toHaveAttribute("data-night", "false");
  });
});
