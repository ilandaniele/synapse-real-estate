import { expect, test } from "@playwright/test";

test.describe("Flujo Y — plano de la home", () => {
  test("la home muestra el esquema de parcelas con su estado y lleva al masterplan", async ({ page }) => {
    await page.goto("/");
    const plan = page.getByTestId("home-plan");
    await plan.scrollIntoViewIfNeeded();
    await expect(plan.getByRole("heading", { name: "El plano del desarrollo" })).toBeVisible();
    const published = Number(await page.getByTestId("stat-units").textContent());
    expect(published).toBeGreaterThan(0);
    await expect(plan.locator('[data-testid^="home-plan-plot-"]')).toHaveCount(published);
    await expect(plan.getByText("Disponible")).toBeVisible();

    await plan.getByTestId("home-plan-cta").click();
    await expect(page).toHaveURL(/\/masterplan$/);
  });
});
