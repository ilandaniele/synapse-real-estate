import { expect, test } from "@playwright/test";

test.describe("Flujo M — descripción de puntos de interés", () => {
  test("al elegir un punto se ve su descripción, también en inglés", async ({ page }) => {
    await page.goto("/ubicacion");
    await expect(page.getByTestId("poi-description")).toHaveCount(0);
    await page.getByRole("button", { name: /Playa del Faro/ }).click();
    await expect(page.getByTestId("poi-description")).toContainText("bandera azul");

    await page.getByTestId("locale-en").click();
    await expect(page.getByTestId("poi-description")).toContainText("Blue Flag");
    await page.getByTestId("locale-es").click();
  });
});
