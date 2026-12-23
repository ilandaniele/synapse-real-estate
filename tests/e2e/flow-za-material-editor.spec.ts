import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { ADMIN, API, adminLogin, waitForPanorama } from "./helpers";

const PANORAMA = path.resolve(import.meta.dirname, "../../storage/demo/panoramas/living.jpg");
const RED_1X1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
const headers = { origin: ADMIN };

/** The e2e database has no Blender tours, so the rendered panorama and its masks are served by the test. */
async function serveRender(page: Page) {
  const cors = { "access-control-allow-origin": "*" };
  await page.route("**/media/demo/e2e/panos/calido-dia/sala.jpg", (route) => route.fulfill({ path: PANORAMA, contentType: "image/jpeg", headers: cors }));
  await page.route("**/media/demo/e2e/panos/mascaras/sala-*.png", (route) => route.fulfill({ body: RED_1X1, contentType: "image/png", headers: cors }));
}

test.describe("Flujo ZA — cambiar materiales de una vista 360", () => {
  test("el admin pinta el sillón, lo publica y el comprador prueba colores propios y elige la variante", async ({ page }) => {
    test.setTimeout(180_000);
    await serveRender(page);
    await adminLogin(page);
    const admin = `${API}/api/v1/admin`;
    const developments = await (await page.request.get(`${admin}/developments`)).json();
    const { id } = developments.find((d: { slug: string }) => d.slug === "lomas-del-faro");
    const units = await (await page.request.get(`${admin}/developments/${id}/units`)).json();
    const created = await page.request.post(`${admin}/developments/${id}/scenes`, {
      headers,
      data: {
        unitId: units.find((u: { code: string }) => u.code === "V6").id,
        slug: "sala-e2e",
        name: "Sala E2E",
        sortOrder: 90,
        panoramaUrl: "/media/demo/e2e/panos/calido-dia/sala.jpg",
        initialView: { yaw: 0, pitch: 0, fov: 1.2 },
      },
    });
    expect(created.status(), await created.text()).toBe(201);
    const base = await created.json();

    await page.goto(`${ADMIN}/developments/${id}`);
    await page.getByTestId("tab-escenas").click();
    await expect(page.getByTestId("scene-materials-living")).toHaveCount(0);
    await page.getByTestId("scene-materials-sala-e2e").click();
    const editor = page.getByTestId("material-editor");
    await expect(editor.getByTestId("material-part-sofa")).toBeVisible();
    await expect(editor.getByTestId("material-part-floor")).toHaveCount(0);
    await expect(editor.getByTestId("material-save")).toBeDisabled();
    await editor.getByTestId("material-part-sofa").getByRole("button", { name: "Azul" }).click();
    await editor.getByTestId("material-save").click();
    await expect(editor.getByTestId("material-label")).toHaveAttribute("aria-invalid", "true");
    await editor.getByTestId("material-label").fill("Sillón azul");
    await editor.getByTestId("material-save").click();
    await expect(page.getByTestId("material-saved")).toContainText("Sillón azul", { timeout: 120_000 });
    await page.getByTestId("material-publish").click();
    await expect(page.getByTestId("material-saved")).toContainText("Ya está en el sitio");

    await page.goto("/tour/villa-6?scene=sala-e2e");
    await waitForPanorama(page, "sala-e2e");
    await page.getByTestId("tour-colors-button").click();
    const colors = page.getByTestId("tour-colors-panel");
    await expect(colors.getByTestId("tour-part-floor")).toHaveCount(0);
    await colors.getByTestId("tour-part-sofa").click();
    await colors.getByTestId("tour-swatch-olive").click();
    await expect(colors.getByRole("status")).toContainText("Aplicando");
    await expect(colors.getByRole("status")).toContainText("solo vos", { timeout: 30_000 });
    await waitForPanorama(page, "sala-e2e");
    await expect(colors.getByTestId("tour-colors-reset")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(colors).toHaveCount(0);

    const painted = page.waitForRequest(/\/media\/processed\/.*-tiles\//);
    await page.getByTestId("tour-variants").getByRole("button", { name: "Sillón azul" }).click();
    await painted;
    await waitForPanorama(page);

    const scenes = await (await page.request.get(`${admin}/developments/${id}/scenes`)).json();
    const variant = scenes.find((s: { variantOf: string | null }) => s.variantOf === base.id);
    for (const sceneId of [variant.id, base.id]) expect((await page.request.delete(`${admin}/scenes/${sceneId}`, { headers })).status()).toBe(204);
    expect((await page.request.post(`${admin}/developments/${id}/publish`, { headers })).status()).toBe(201);
  });
});
