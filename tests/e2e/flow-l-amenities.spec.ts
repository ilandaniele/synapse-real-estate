import { expect, test } from "@playwright/test";
import { ADMIN, adminLogin } from "./helpers";

test.describe("Flujo L — amenities", () => {
  test("el showroom muestra los amenities en Áreas, también en inglés", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nav-areas").click();
    await expect(page).toHaveURL(/\/areas$/);
    const cards = page.getByTestId("amenity-card");
    await expect(cards).toHaveCount(4);
    await expect(cards.first()).toContainText("Piscina comunitaria");

    await page.getByTestId("locale-en").click();
    await expect(cards.first()).toContainText("Shared pool");
    await expect(cards.nth(1)).toContainText("Gym");
    await page.getByTestId("locale-es").click();
  });

  test("el admin crea un amenity, valida el orden y lo borra", async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${ADMIN}/developments`);
    await page.getByTestId("dev-row-lomas-del-faro").click();
    await page.getByTestId("tab-amenities").click();
    await expect(page.getByTestId("amenity-row")).toHaveCount(4);

    await page.getByTestId("amenity-create-open").click();
    const form = page.getByTestId("amenity-form");
    await form.getByTestId("amenity-field-name").fill("Ascensor E2E");
    await form.getByTestId("amenity-field-order").fill("-1");
    await form.getByTestId("amenity-save").click();
    await expect(form.getByTestId("amenity-field-order")).toHaveAttribute("aria-invalid", "true");
    await form.getByTestId("amenity-field-order").fill("0");
    await form.getByTestId("amenity-save").click();
    await expect(page.getByTestId("amenity-dialog")).toHaveCount(0);
    await expect(page.getByTestId("amenity-row")).toHaveCount(5);
    await expect(page.getByTestId("amenity-row").first()).toContainText("Ascensor E2E");

    await page.getByTestId("amenity-row").first().getByTestId("amenity-edit").click();
    await page.getByTestId("amenity-delete").click();
    await page.getByTestId("amenity-delete-confirm").click();
    await expect(page.getByTestId("amenity-row")).toHaveCount(4);
  });
});
