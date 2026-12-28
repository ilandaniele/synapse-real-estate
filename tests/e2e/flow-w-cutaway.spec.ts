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

  for (const viewport of [{ width: 412, height: 839 }, { width: 375, height: 667 }]) {
    test(`en un celular de ${viewport.width}×${viewport.height} la villa elegida queda a la vista por encima de la ficha @touch`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/masterplan");
      await waitForMasterplan(page);
      await page.getByTestId("masterplan-label-V6").click();
      const boxOf = (testId: string) => page.getByTestId(testId).boundingBox();
      const expectVillaInView = () =>
        expect(async () => {
          const moving = (await boxOf("masterplan-label-V6"))!;
          await page.waitForTimeout(600);
          const label = (await boxOf("masterplan-label-V6"))!;
          expect(Math.abs(label.y - moving.y)).toBeLessThan(0.5);

          const slider = await boxOf("time-of-day");
          const card = (await boxOf("unit-card"))!;
          expect(label.y).toBeGreaterThan(slider ? slider.y + slider.height : 64);
          expect(card.y - (label.y + label.height)).toBeGreaterThan(60);
        }).toPass({ timeout: 15_000 });

      await expectVillaInView();
      await page.getByTestId("unit-card-cutaway").click();
      await expectVillaInView();
    });
  }
});
