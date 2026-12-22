import { expect, test } from "@playwright/test";
import { ADMIN, API, adminLogin } from "./helpers";

test.describe("Flujo C — admin crea unidad, publica y el público lo ve", () => {
  test("crear villa V9, publicar, verla en /unidades y restaurar la versión anterior", async ({ page, browser }) => {
    await adminLogin(page);
    await page.goto(`${ADMIN}/developments`);
    await page.getByTestId("dev-row-lomas-del-faro").click();
    await page.getByTestId("tab-unidades").click();

    await page.getByTestId("unit-create-open").click();
    const form = page.getByTestId("unit-form");
    await form.getByTestId("unit-field-code").fill("V9");
    await form.getByTestId("unit-field-name").fill("Villa 9");
    await form.getByTestId("unit-field-en-name").fill("Villa Nine");
    await form.getByTestId("unit-field-slug").fill("villa-9");
    await form.getByTestId("unit-field-price").fill("910000.00");
    await form.getByTestId("unit-field-interiorArea").fill("250");
    await form.getByTestId("unit-field-plotArea").fill("830");
    await form.getByTestId("unit-field-bedrooms").fill("4");
    await form.getByTestId("unit-field-bathrooms").fill("3");
    await form.getByTestId("unit-save").click();
    await expect(page.getByTestId("unit-row-V9")).toBeVisible();

    await expect(page.getByTestId("auto-published-lomas-del-faro")).toContainText(/versi[oó]n\s*2/i);

    await page.goto("/unidades");
    await expect(page.getByTestId("unit-row-V9")).toBeVisible();
    await page.goto("/unidades/villa-9");
    await expect(page.getByTestId("unit-sheet")).toContainText("910.000");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Villa 9");
    const englishVisitor = await browser.newPage({ baseURL: test.info().project.use.baseURL, locale: "en-US" });
    await englishVisitor.goto("/unidades/villa-9");
    await expect(englishVisitor.getByRole("heading", { level: 1 })).toContainText("Villa Nine");
    await englishVisitor.close();

    await page.goto(`${ADMIN}/developments`);
    await page.getByTestId("dev-row-lomas-del-faro").click();
    await page.getByTestId("tab-publicar").click();
    await page.getByTestId("publication-diff-2").click();
    await expect(page.getByTestId("publication-diff-modal").getByTestId("diff-units-added")).toContainText("Villa 9");
    await page.keyboard.press("Escape");

    await page.getByTestId("publication-restore-1").click();
    await expect(page.getByTestId("publication-restore-modal").getByTestId("diff-units-removed")).toContainText("Villa 9");
    await page.getByTestId("publication-restore-confirm").click();
    await expect(page.getByTestId("publication-row-3")).toContainText("restaurada de v1");

    const visitor = await browser.newPage({ baseURL: test.info().project.use.baseURL, locale: "es-ES" });
    await visitor.goto("/unidades");
    await expect(visitor.getByTestId("unit-row-V6")).toBeVisible();
    await expect(visitor.getByTestId("unit-row-V9")).toHaveCount(0);
    await visitor.close();

    await page.getByTestId("tab-unidades").click();
    await page.getByTestId("unit-edit-V9").click();
    await page.getByTestId("unit-delete").click();
    await page.getByTestId("unit-delete-confirm").click();
    await expect(page.getByTestId("unit-row-V9")).toHaveCount(0);
    await expect(page.getByTestId("auto-published-lomas-del-faro")).toContainText(/versi[oó]n\s*4/i);
  });

  test("un proyecto sin publicar no sale al sitio hasta que alguien lo publica", async ({ page, request }) => {
    await adminLogin(page);
    const created = await page.request.post(`${API}/api/v1/admin/developments`, {
      headers: { origin: ADMIN },
      data: { name: "Borrador E2E", tagline: "", description: "", slug: "borrador-e2e", city: "Montevideo", country: "UY", currency: "USD", lat: -34.9, lng: -56.1 },
    });
    expect(created.status(), await created.text()).toBe(201);
    const { id } = await created.json();
    const publicStatus = async () => (await request.get(`${API}/api/v1/public/developments/borrador-e2e/manifest`)).status();

    await page.goto(`${ADMIN}/developments/${id}`);
    await page.getByTestId("tab-unidades").click();
    await page.getByTestId("unit-create-open").first().click();
    const form = page.getByTestId("unit-form");
    for (const [field, value] of Object.entries({ code: "B1", name: "Casa 1", price: "100000.00", interiorArea: "80", plotArea: "200", bedrooms: "2", bathrooms: "1" })) {
      await form.getByTestId(`unit-field-${field}`).fill(value);
    }
    await form.getByTestId("unit-save").click();
    await expect(page.getByTestId("unit-row-B1")).toBeVisible();
    await expect(page.getByTestId("auto-publish-borrador-e2e")).toContainText("todavía no está en el sitio");
    expect(await publicStatus()).toBe(404);

    await page.getByTestId("auto-publish-first-borrador-e2e").click();
    await expect(page.getByTestId("auto-published-borrador-e2e")).toContainText(/versi[oó]n\s*1/i);
    expect(await publicStatus()).toBe(200);
    expect((await page.request.delete(`${API}/api/v1/admin/developments/${id}`, { headers: { origin: ADMIN } })).status()).toBe(204);
  });

  test("VIEWER no ve acciones de escritura; login inválido muestra error", async ({ page }) => {
    await page.goto(`${ADMIN}/login`);
    await page.getByTestId("login-email").fill("owner@synapse.local");
    await page.getByTestId("login-password").fill("wrong-password");
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("login-error")).toBeVisible();

    await adminLogin(page, "viewer@synapse.local");
    await page.goto(`${ADMIN}/developments`);
    await page.getByTestId("dev-row-lomas-del-faro").click();
    await page.getByTestId("tab-unidades").click();
    await expect(page.getByTestId("unit-row-V6")).toBeVisible();
    await expect(page.getByTestId("unit-create-open")).toHaveCount(0);
  });
});
