import { expect, test } from "@playwright/test";
import { waitForMasterplan } from "./helpers";

test.describe("Flujo U — etiquetas flotantes de amenities en el masterplan", () => {
  test("el visitante abre la ficha de la piscina y vuelve a una villa", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop project only");
    await page.goto("/masterplan");
    await waitForMasterplan(page);

    const pool = page.getByRole("button", { name: "Piscina comunitaria", exact: true });
    await pool.click();
    await expect(pool).toHaveAttribute("aria-pressed", "true");
    const card = page.getByTestId("masterplan-amenity-card");
    await expect(card).toContainText("Piscina exterior con solárium");

    await page.getByTestId("masterplan-label-V1").click();
    await expect(card).toHaveCount(0);
    await expect(page.getByTestId("unit-card")).toContainText("Villa 1");
    await expect(pool).toHaveAttribute("aria-pressed", "false");
  });
});
