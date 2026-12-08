import { expect, test } from "@playwright/test";

test.describe("Flujo Y — plano del proyecto", () => {
  test("la página del proyecto muestra el esquema de parcelas con su estado y lleva al masterplan", async ({ page }) => {
    await page.goto("/proyectos/lomas-del-faro");
    const plan = page.getByTestId("home-plan");
    await plan.scrollIntoViewIfNeeded();
    await expect(plan.getByRole("heading", { name: "El plano del desarrollo" })).toBeVisible();
    const plots = plan.locator('[data-testid^="home-plan-plot-"]');
    await expect(plots.first()).toBeVisible();
    expect(await plots.count()).toBeGreaterThan(1);
    await expect(plan.getByText("Disponible")).toBeVisible();

    await plan.getByTestId("home-plan-cta").click();
    await expect(page).toHaveURL(/\/masterplan$/);
  });
});
