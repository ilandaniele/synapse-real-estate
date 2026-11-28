import { expect, test } from "@playwright/test";
import { ADMIN, adminLogin } from "./helpers";

test.describe("Flujo K — avance de obra", () => {
  test("el showroom publica la línea de tiempo más reciente primero, también en inglés", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nav-obra").click();
    await expect(page).toHaveURL(/\/obra$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Avance de obra");
    await expect(page.getByTestId("progress-current")).toContainText("60 %");
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");
    const entries = page.getByTestId("progress-entry");
    await expect(entries).toHaveCount(3);
    await expect(entries.first()).toContainText("Cerramientos y cubiertas");
    await expect(entries.first().locator("time")).toHaveAttribute("datetime", "2026-09-21");

    await page.getByTestId("locale-en").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Construction progress");
    await expect(entries.first()).toContainText("Walls and roofs");
    await expect(entries.first().locator("time")).toHaveText("21 September 2026");
    await page.getByTestId("locale-es").click();
  });

  test("el admin registra un avance, valida el porcentaje y lo borra", async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${ADMIN}/developments`);
    await page.getByTestId("dev-row-lomas-del-faro").click();
    await page.getByTestId("tab-obra").click();
    await expect(page.getByTestId("progress-row")).toHaveCount(3);

    await page.getByTestId("progress-create-open").click();
    const form = page.getByTestId("progress-form");
    await form.getByTestId("progress-field-day").fill("2026-11-02");
    await form.getByTestId("progress-field-percent").fill("120");
    await form.getByTestId("progress-field-title").fill("Instalaciones E2E");
    await form.getByTestId("progress-save").click();
    await expect(form.getByTestId("progress-field-percent")).toHaveAttribute("aria-invalid", "true");
    await form.getByTestId("progress-field-percent").fill("75");
    await form.getByTestId("progress-save").click();
    await expect(page.getByTestId("progress-dialog")).toHaveCount(0);
    await expect(page.getByTestId("progress-row")).toHaveCount(4);
    await expect(page.getByTestId("progress-row").first()).toContainText("Instalaciones E2E");

    await page.getByTestId("progress-row").first().getByTestId("progress-edit").click();
    await page.getByTestId("progress-delete").click();
    await page.getByTestId("progress-delete-confirm").click();
    await expect(page.getByTestId("progress-row")).toHaveCount(3);
  });
});
