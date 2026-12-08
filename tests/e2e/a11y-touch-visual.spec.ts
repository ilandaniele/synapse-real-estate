import { expect, test } from "@playwright/test";
import { isInViewport, pinch, swipe, waitForMasterplan, waitForPanorama } from "./helpers";

test.describe("Accesibilidad por teclado", () => {
  test("el menú principal se recorre con Tab y tiene foco visible", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    const target = page.getByTestId("nav-proyectos");
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press("Tab");
      if (await target.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(target).toBeFocused();
    const outline = await target.evaluate((el) => {
      const s = getComputedStyle(el);
      return `${s.outlineStyle} ${s.outlineWidth} ${s.boxShadow}`;
    });
    expect(outline).not.toBe("none 0px none");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/proyectos/);
  });

  test("a 390 px el encabezado entra en el ancho y el menú se abre con el botón", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.getByTestId("nav-toggle").click();
    await page.getByTestId("nav-proyectos").click();
    await expect(page).toHaveURL(/\/proyectos/);
  });

  test("seleccionar una villa con teclado desde el listado", async ({ page }) => {
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    await page.getByTestId("unit-row-V3").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("unit-card")).toContainText("Villa 3");
  });
});

test.describe("Lector de pantalla", () => {
  test("el menú principal se anuncia con sus enlaces", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation").first()).toMatchAriaSnapshot({ name: "nav.aria.yml" });
  });

  test("la ficha de una villa anuncia nombre, estado, datos y acciones", async ({ page }) => {
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    await page.getByTestId("unit-row-V3").click();
    await expect(page.getByTestId("unit-card")).toMatchAriaSnapshot({ name: "unit-card.aria.yml" });
  });

  test("el formulario de contacto anuncia campos y errores", async ({ page }) => {
    await page.goto("/contacto");
    const form = page.getByTestId("lead-form");
    await page.getByTestId("lead-submit").click();
    await expect(form).toMatchAriaSnapshot({ name: "lead-form-errors.aria.yml" });
  });
});

test.describe("Táctil @touch", () => {
  test("menú móvil, tap en villa y tour con tap en hotspot", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile project only");
    await page.goto("/");
    await page.getByRole("button", { name: /men[uú]/i }).tap();
    await page.getByTestId("nav-proyectos").tap();
    await expect(page).toHaveURL(/\/proyectos/);
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    await page.getByRole("button", { name: "Unidades y filtros" }).tap();
    await page.getByTestId("unit-row-V6").tap();
    await expect(page.getByTestId("unit-card")).toContainText("Villa 6");

    await page.goto("/tour/villa-6?scene=living");
    await waitForPanorama(page, "living");
    const hotspot = page.getByTestId("hotspot-comedor");
    const viewer = page.getByTestId("panorama-viewer");
    for (let i = 0; i < 20 && !(await isInViewport(page, hotspot)); i++) {
      const box = await hotspot.boundingBox();
      await swipe(page, viewer, box && box.x < 0 ? 0.4 : -0.4);
    }
    await hotspot.tap();
    await waitForPanorama(page, "comedor");
  });

  test("tocar la etiqueta de una villa la selecciona", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile project only");
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    const label = page.getByTestId("masterplan-label-V6");
    await label.tap();
    await expect(label).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("unit-card")).toContainText("Villa 6");
  });

  test("en pantalla vertical todas las etiquetas entran en el ancho", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile project only");
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    const width = page.viewportSize()?.width ?? 0;
    for (const label of await page.locator('[data-testid^="masterplan-label-"]').all()) {
      const box = await label.boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= width, (await label.getAttribute("data-testid")) ?? "label").toBe(true);
    }
  });

  test("la etiqueta de un punto de información junto al borde entra en pantalla", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile project only");
    await page.goto("/tour/villa-6?scene=living");
    await waitForPanorama(page, "living");
    const info = page.locator('[data-hotspot-type="INFO"]').first();
    const fits = async () => {
      const width = page.viewportSize()?.width ?? 0;
      const box = await info.locator("xpath=following-sibling::span[1]").boundingBox();
      return box !== null && box.x >= 0 && box.x + box.width <= width;
    };
    await expect.poll(fits).toBe(true);
    await info.tap();
    const popover = info.locator("xpath=following-sibling::div[1]");
    await expect(popover).toBeVisible();
    const width = page.viewportSize()?.width ?? 0;
    await expect.poll(async () => {
      const box = await popover.boundingBox();
      return box !== null && box.x >= 0 && box.x + box.width <= width;
    }).toBe(true);
  });

  test("pellizcar con dos dedos acerca el masterplan", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile project only");
    await page.goto("/masterplan");
    const canvas = await waitForMasterplan(page);
    const labelGap = async () => {
      const [a, b] = await Promise.all(["V1", "V7"].map((code) => page.getByTestId(`masterplan-label-${code}`).boundingBox()));
      if (!a || !b) throw new Error("masterplan labels have no box");
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const before = await labelGap();
    await pinch(page, canvas, 2.5, { yFraction: 0.2 });
    await expect.poll(labelGap).toBeGreaterThan(before * 1.2);
  });
});

test.describe("Regresión visual @visual", () => {
  for (const [name, path] of [
    ["home", "/"],
    ["unidades", "/unidades"],
    ["ficha-villa-6", "/unidades/villa-6"],
    ["contacto", "/contacto"],
  ] as const) {
    test(`captura ${name}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
    });
  }

  test("captura masterplan (canvas enmascarado)", async ({ page }) => {
    await page.goto("/masterplan");
    await waitForMasterplan(page);
    await expect(page).toHaveScreenshot("masterplan.png", { mask: [page.getByTestId("masterplan-canvas")] });
  });
});
