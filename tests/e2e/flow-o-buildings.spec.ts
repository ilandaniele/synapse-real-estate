import { expect, test, type Page } from "@playwright/test";
import { ADMIN, adminLogin, waitForMasterplan } from "./helpers";

async function openDevelopmentTab(page: Page, tab: string) {
  await page.goto(`${ADMIN}/developments`);
  await page.getByTestId("dev-row-lomas-del-faro").click();
  await page.getByTestId(`tab-${tab}`).click();
}

async function publish(page: Page) {
  await openDevelopmentTab(page, "publicar");
  await page.getByTestId("publish-button").click();
  await expect(page.getByTestId("publish-result")).toContainText(/versi[oó]n/i);
}

test.describe("Flujo O — edificios y disponibilidad por piso", () => {
  test("el admin ubica una unidad en un piso, el showroom filtra por piso y la ficha lo muestra", async ({ page, browser }) => {
    await adminLogin(page);
    await openDevelopmentTab(page, "edificios");
    await page.getByTestId("building-create-open").first().click();
    const form = page.getByTestId("building-form");
    await form.getByTestId("building-field-code").fill("TE2E");
    await form.getByTestId("building-field-name").fill("Torre E2E");
    await form.getByTestId("building-field-floors").fill("0");
    await form.getByTestId("building-save").click();
    await expect(form.getByTestId("building-field-floors")).toHaveAttribute("aria-invalid", "true");
    await form.getByTestId("building-field-floors").fill("3");
    await form.getByTestId("building-field-marker-pick").click();
    const picker = form.getByTestId("model-picker");
    await expect(picker).toHaveAttribute("data-status", "ready");
    await picker.locator("canvas").click();
    for (const axis of ["x", "y", "z"]) {
      await expect(form.getByTestId(`building-field-marker-${axis}`)).toHaveValue(/^-?\d+(\.\d+)?$/);
    }
    await form.getByTestId("building-field-marker-pick").click();
    await expect(picker).toHaveCount(0);
    await form.getByTestId("building-save").click();
    await expect(page.getByTestId("building-row")).toHaveCount(1);

    await page.getByTestId("tab-unidades").click();
    await page.getByTestId("unit-edit-V3").click();
    const unitForm = page.getByTestId("unit-form");
    await unitForm.getByTestId("unit-field-building").selectOption({ label: "Torre E2E" });
    await unitForm.getByTestId("unit-field-floorLevel").selectOption({ label: "Piso 2" });
    await unitForm.getByTestId("unit-save").click();
    await expect(page.getByTestId("unit-dialog")).toHaveCount(0);

    for (const label of ["Piso 1", "Piso 2"]) {
      await page.getByTestId("units-bulk-open").click();
      await expect(page.getByTestId("bulk-floor-V7")).toHaveCount(0);
      await page.getByTestId("bulk-floor-V3").selectOption({ label });
      await expect(page.getByTestId("units-bulk-save")).toHaveText("Guardar 1 cambio");
      await page.getByTestId("units-bulk-save").click();
      await expect(page.getByTestId("units-bulk-editor")).toHaveCount(0);
      await page.getByTestId("unit-edit-V3").click();
      await expect(page.getByTestId("unit-form").getByTestId("unit-field-floorLevel")).toHaveValue(label === "Piso 1" ? "1" : "2");
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("unit-dialog")).toHaveCount(0);
    }
    await publish(page);

    await page.goto("/unidades");
    const chips = page.getByTestId("building-stack").getByTestId("floor-chip");
    await expect(chips).toHaveCount(3);
    await expect(chips.first()).toContainText("Piso 2");
    await expect(chips.first()).toContainText("de 1 disponibles");
    await expect(chips.last()).toBeDisabled();
    await chips.first().click();
    await expect(chips.first()).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("units-grid").locator("li")).toHaveCount(1);
    await expect(page.getByTestId("unit-row-V3")).toBeVisible();
    await chips.first().click();
    await expect(page.getByTestId("units-grid").locator("li")).not.toHaveCount(1);

    await page.goto("/masterplan");
    await waitForMasterplan(page);
    const floor = page.getByTestId("masterplan-floor-TE2E-2");
    await expect(floor).toContainText("1/1");
    await expect(page.getByTestId("masterplan-floor-TE2E-0")).toBeDisabled();
    await floor.click();
    await expect(floor).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("unit-count")).toContainText(/^1 /);
    await floor.click();
    await expect(floor).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("unit-count")).not.toContainText(/^1 /);

    await page.getByTestId("unit-row-V3").click();
    const card = page.getByTestId("unit-card");
    await expect(card.getByTestId("unit-card-cutaway")).toHaveCount(0);
    await card.getByTestId("unit-card-balcony").click();
    await expect(card.getByTestId("unit-card-balcony")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("masterplan-canvas")).toHaveAttribute("data-balcony-unit", /.+/);

    await page.goto("/unidades/villa-3");
    await expect(page.getByTestId("unit-sheet")).toContainText("Torre E2E");
    await expect(page.getByTestId("unit-sheet")).toContainText("Piso 2");

    await openDevelopmentTab(page, "edificios");
    await page.getByTestId("building-edit").click();
    await page.getByTestId("building-delete").click();
    await page.getByTestId("building-delete-confirm").click();
    await expect(page.getByTestId("building-row")).toHaveCount(0);
    await publish(page);

    const visitor = await browser.newPage({ baseURL: test.info().project.use.baseURL, locale: "es-ES" });
    await visitor.goto("/unidades");
    await expect(visitor.getByTestId("units-grid")).toBeVisible();
    await expect(visitor.getByTestId("building-floors")).toHaveCount(0);
    await visitor.goto("/masterplan");
    await waitForMasterplan(visitor);
    await expect(visitor.getByTestId("masterplan-floor-TE2E-2")).toHaveCount(0);
    await visitor.close();
  });
});
