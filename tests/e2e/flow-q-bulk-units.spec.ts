import { expect, test } from "@playwright/test";
import { ADMIN, adminLogin } from "./helpers";

test.describe("Flujo Q — edición masiva de unidades", () => {
  test("el admin cambia precios de varias unidades en una tabla y los guarda juntos", async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${ADMIN}/developments`);
    await page.getByTestId("dev-row-lomas-del-faro").click();
    await page.getByTestId("tab-unidades").click();
    await page.getByTestId("units-bulk-open").click();

    const priceV7 = page.getByTestId("bulk-price-V7");
    const priceV8 = page.getByTestId("bulk-price-V8");
    const original = { V7: await priceV7.inputValue(), V8: await priceV8.inputValue() };
    const save = page.getByTestId("units-bulk-save");
    await expect(save).toBeDisabled();

    await priceV7.fill("1.234");
    await save.click();
    await expect(priceV7).toHaveAttribute("aria-invalid", "true");

    await priceV7.fill("777777");
    await priceV8.fill("888888");
    await expect(save).toHaveText("Guardar 2 cambios");
    await save.click();
    await expect(page.getByTestId("units-bulk-editor")).toHaveCount(0);
    await expect(page.getByTestId("unit-row-V7")).toContainText("777");
    await expect(page.getByTestId("unit-row-V8")).toContainText("888");

    await page.getByTestId("units-bulk-open").click();
    await priceV7.fill(original.V7);
    await priceV8.fill(original.V8);
    await save.click();
    await expect(page.getByTestId("units-bulk-editor")).toHaveCount(0);
    await expect(page.getByTestId("unit-row-V7")).not.toContainText("777");
  });
});
