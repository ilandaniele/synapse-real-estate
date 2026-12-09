import { expect, test } from "@playwright/test";

test.describe("Flujo Z — link directo al tour de otro proyecto", () => {
  test("abre el tour del dúplex sin pasar por su proyecto y el link copiado lo vuelve a abrir", async ({ page, context }) => {
    await page.goto("/tour/duplex-a?proyecto=duplex");
    await expect(page.getByTestId("tour-root")).toBeVisible();
    await expect(page).toHaveURL(/proyecto=duplex/);
    await expect(page).toHaveURL(/scene=da-/);
    const shared = page.url();

    const other = await context.browser()!.newPage();
    await other.goto(shared);
    await expect(other.getByTestId("tour-root")).toBeVisible();
    await other.close();
  });

  test("un link al masterplan con proyecto abre ese proyecto aunque se haya visto otro", async ({ page }) => {
    await page.goto("/masterplan");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Dúplex Las Acacias");

    await page.goto("/masterplan?proyecto=duplex");
    await expect(page.getByText("Masterplan no disponible")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("synapse.activeDevelopment"))).toBe("duplex");
  });

  test("un link viejo sin proyecto encuentra la unidad en el dúplex", async ({ page }) => {
    await page.goto("/tour/duplex-a");
    await expect(page.getByTestId("tour-root")).toBeVisible();
    await expect(page).toHaveURL(/proyecto=duplex/);

    await page.evaluate(() => localStorage.clear());
    await page.goto("/unidades/duplex-a");
    await expect(page.getByTestId("unit-sheet-name")).toBeVisible();
  });
});
