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
});
