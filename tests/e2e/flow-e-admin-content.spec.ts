import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { ADMIN, adminLogin, PNG_1X1 } from "./helpers";


async function openDevelopmentTab(page: Page, tab: string) {
  await page.goto(`${ADMIN}/developments`);
  await page.getByTestId("dev-row-lomas-del-faro").click();
  await page.getByTestId(`tab-${tab}`).click();
}

async function loginWith(page: Page, email: string, password: string) {
  await page.goto(`${ADMIN}/login`);
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("login-submit").click();
  await expect(page).not.toHaveURL(/\/login/);
}

test.describe("Flujo E — contenidos, miembros y cuenta en el admin", () => {
  test("galería con imagen subida, punto de interés y lista de planos", async ({ page }) => {
    await adminLogin(page);
    await openDevelopmentTab(page, "galeria");
    await expect(page.getByTestId("gallery-row").first()).toBeVisible();
    const before = await page.getByTestId("gallery-row").count();
    await page.getByTestId("gallery-create-open").click();
    const gallery = page.getByTestId("gallery-form");
    await gallery.getByTestId("gallery-field-title").fill("Terraza E2E");
    await gallery.getByTestId("gallery-field-credit").fill("Render propio");
    await gallery.getByTestId("gallery-field-image").setInputFiles({ name: "terraza.png", mimeType: "image/png", buffer: PNG_1X1 });
    await expect(gallery.getByTestId("gallery-field-image-preview")).toBeVisible();
    await gallery.getByTestId("gallery-save").click();
    await expect(page.getByTestId("gallery-dialog")).toHaveCount(0);
    await expect(page.getByTestId("gallery-row")).toHaveCount(before + 1);
    await expect(page.getByTestId("gallery-table")).toContainText("Terraza E2E");
    await page.getByRole("button", { name: "Editar Terraza E2E" }).click();
    await page.getByTestId("gallery-delete").click();
    await page.getByTestId("gallery-delete-confirm").click();
    await expect(page.getByTestId("gallery-row")).toHaveCount(before);

    await page.getByTestId("tab-ubicacion").click();
    await page.getByTestId("poi-create-open").click();
    const poi = page.getByTestId("poi-form");
    await poi.getByTestId("poi-field-name").fill("Club de pádel");
    await poi.getByTestId("poi-field-lat").fill("200");
    await poi.getByTestId("poi-field-lng").fill("-4.88");
    await poi.getByTestId("poi-field-description").fill("Pistas cubiertas");
    await poi.getByTestId("poi-save").click();
    await expect(poi.getByTestId("poi-field-lat")).toHaveAttribute("aria-invalid", "true");
    await poi.getByTestId("poi-field-lat").fill("36.51");
    await poi.getByTestId("poi-save").click();
    await expect(page.getByTestId("poi-table")).toContainText("Club de pádel");

    await page.getByTestId("tab-plano").click();
    await expect(page.getByTestId("floorplan-row").first()).toBeVisible();
    await expect(page.getByTestId("plan-editor")).toBeVisible();

    const canvas = page.getByTestId("route-canvas");
    for (const [x, y] of [[0.2, 0.3], [0.5, 0.5], [0.8, 0.4]] as const) {
      const box = (await canvas.boundingBox())!;
      await canvas.click({ position: { x: box.width * x, y: box.height * y } });
    }
    await expect(page.getByTestId("route-point")).toHaveCount(3);
    await page.getByTestId("route-undo").click();
    await expect(page.getByTestId("route-point")).toHaveCount(2);
    await page.getByTestId("route-save").click();
    await expect(page.getByTestId("route-save")).toBeDisabled();
    await page.reload();
    await page.getByTestId("tab-plano").click();
    await expect(page.getByTestId("route-point")).toHaveCount(2);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("route-download").click()]);
    expect(download.suggestedFilename()).toMatch(/^ruta-camara-.+\.json$/);
    const exported = JSON.parse(await readFile((await download.path())!, "utf-8"));
    expect(exported.points).toHaveLength(2);
    expect(exported.points[0].x).toBeCloseTo(0.2, 1);

    await page.getByTestId("route-clear").click();
    await page.getByTestId("route-save").click();
    await expect(page.getByTestId("route-count")).toHaveText("0 puntos");
    await expect(page.getByTestId("route-save")).toBeDisabled();
  });

  test("propietario crea un miembro que cambia su contraseña y no ve Miembros", async ({ page }) => {
    const email = `e2e-${Date.now()}@synapse.local`;
    const initial = "initial-password-123";
    const rotated = "rotated-password-456";

    await adminLogin(page);
    await page.getByTestId("nav-members").click();
    await expect(page.getByTestId("member-table")).toContainText("owner@synapse.local");
    await page.getByTestId("member-create-open").click();
    const form = page.getByTestId("member-form");
    await form.getByTestId("member-field-email").fill(email);
    await form.getByTestId("member-field-name").fill("Visitante E2E");
    await form.getByTestId("member-field-role").selectOption("VIEWER");
    await form.getByTestId("member-field-password").fill(initial);
    await form.getByTestId("member-save").click();
    await expect(page.getByTestId("member-table")).toContainText(email);
    await page.getByTestId("logout").click();

    await loginWith(page, email, initial);
    await expect(page.getByTestId("nav-members")).toHaveCount(0);
    await page.getByTestId("nav-account").click();
    await page.getByTestId("password-current").fill("not-the-password");
    await page.getByTestId("password-new").fill(rotated);
    await page.getByTestId("password-confirm").fill(rotated);
    await page.getByTestId("password-save").click();
    await expect(page.getByTestId("password-error")).toContainText("La contraseña actual no es correcta.");

    await page.getByTestId("password-current").fill(initial);
    await page.getByTestId("password-save").click();
    await expect(page.getByTestId("password-saved")).toBeVisible();
    await page.getByTestId("logout").click();
    await loginWith(page, email, rotated);
  });
});
