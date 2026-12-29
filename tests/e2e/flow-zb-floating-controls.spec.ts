import { expect, test, type Locator, type Page } from "@playwright/test";
import { waitForMasterplan, waitForPanorama } from "./helpers";

/** The seed has no chat number, so the floating button needs one from the API response. */
async function withWhatsApp(page: Page) {
  await page.route("**/api/v1/public/developments/*/manifest*", async (route) => {
    const response = await route.fetch();
    const manifest = await response.json();
    manifest.development.whatsappNumber = "+5491100000000";
    await route.fulfill({ response, json: manifest });
  });
}

async function expectApart(a: Locator, b: Locator) {
  const [p, q] = await Promise.all([a.boundingBox(), b.boundingBox()]);
  if (!p || !q) throw new Error("both elements need a box");
  const overlap = p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height;
  expect(overlap, `${JSON.stringify(p)} over ${JSON.stringify(q)}`).toBe(false);
}

test.describe("Flujo ZB — controles flotantes", () => {
  for (const tag of ["", " @touch"]) {
    test(`el botón de WhatsApp no tapa los controles de la maqueta ni las estancias del tour${tag}`, async ({ page }) => {
      await withWhatsApp(page);
      await page.goto("/masterplan");
      await waitForMasterplan(page);
      const chat = page.getByTestId("whatsapp-button");
      await expectApart(chat, page.getByTestId("time-of-day-value"));
      await page.getByTestId("masterplan-label-V6").click();
      await expect(page.getByTestId("unit-card")).toBeVisible();
      await expectApart(chat, page.getByTestId("unit-card"));

      await page.goto("/tour/villa-6");
      await waitForPanorama(page);
      await expectApart(chat, page.getByTestId("scene-strip"));
    });
  }

  test("las etiquetas de la maqueta quedan por debajo de la ficha", async ({ page }) => {
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    await page.getByTestId("masterplan-label-V6").click();
    await expect(page.getByTestId("unit-card")).toBeVisible();
    const covered = await page.getByTestId("masterplan-label-V7").evaluate((label) => {
      const card = document.querySelector('[data-testid="unit-card"]')!;
      const target = card.getBoundingClientRect();
      const start = label.getBoundingClientRect();
      label.style.transition = "none";
      label.style.transform = `translate(${target.x + 60 - start.x}px, ${target.y + 60 - start.y}px)`;
      const { left, top, width, height } = label.getBoundingClientRect();
      return card.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    });
    expect(covered).toBe(true);
  });

  test("los interiores se descargan recién al quitar el techo", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (request) => requested.push(request.url()));
    const interiors = () => requested.filter((url) => url.endsWith("/masterplan-interiors.glb")).length;
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    await page.getByTestId("masterplan-label-V6").click();
    expect(interiors()).toBe(0);

    const download = page.waitForResponse("**/masterplan-interiors.glb");
    await page.getByTestId("unit-card-cutaway").click();
    expect((await download).ok()).toBe(true);
    await expect(page.getByTestId("masterplan-interiors-loading")).toHaveCount(0);
    await expect(page.getByTestId("masterplan-error")).toHaveCount(0);
  });

  test("si los interiores no se descargan, la maqueta sigue andando", async ({ page }) => {
    await page.route("**/masterplan-interiors.glb", (route) => route.abort());
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    await page.getByTestId("masterplan-label-V6").click();
    await page.getByTestId("unit-card-cutaway").click();
    await expect(page.getByTestId("masterplan-interiors-loading")).toHaveCount(0);
    await expect(page.getByTestId("masterplan-error")).toHaveCount(0);
    await expect(page.getByTestId("masterplan-label-V6")).toBeVisible();
  });
});
