import { expect, test } from "@playwright/test";

test.describe("Flujo Z — barra, búsqueda y orden de la portada", () => {
  test("la barra muestra el logo, las secciones en mayúsculas y la búsqueda lleva al proyecto", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("header").first();
    await expect(header.getByTestId("site-name")).toHaveAttribute("href", "/");
    await expect(header.getByTestId("nav-proyectos")).toHaveCSS("text-transform", "uppercase");
    await expect(header.getByTestId("nav-account")).toHaveCount(0);
    await expect(page.getByTestId("nav-account")).toHaveCount(1);

    const hero = await page.getByTestId("portfolio-brand").boundingBox();
    const projects = await page.locator("#proyectos").boundingBox();
    expect(hero!.y).toBeLessThan(projects!.y);
    await expect(page.getByTestId("hero-image")).toBeVisible();

    await page.getByTestId("site-search-open").click();
    await page.getByTestId("site-search-input").fill("alamos");
    const result = page.getByTestId("site-search-results").getByRole("link", { name: /Torre Los Álamos/ });
    await expect(result).toBeVisible();
    await result.click();
    await expect(page).toHaveURL(/\/proyectos\/edificio-7-pisos/);
    await expect(page.getByTestId("site-search")).toHaveCount(0);

    await page.getByTestId("site-search-open").click();
    await page.getByTestId("site-search-input").fill("zzz-sin-resultados");
    await expect(page.getByTestId("site-search")).toContainText("No encontramos resultados");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("site-search")).toHaveCount(0);
  });
});

test.describe("Flujo Z — sitio de Synapse Real Estate", () => {
  test("planes, cotizador y consulta llegan al formulario y se envían", async ({ page }) => {
    await page.goto("/synapse");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Mostrá tus proyectos en 3D inmersivo");
    await expect(page.locator("header").first()).toHaveCount(1);
    await expect(page.getByTestId("site-footer")).toHaveCount(0);
    await expect(page.getByTestId("synapse-portal")).toHaveAttribute("href", /^http:\/\/localhost:3001/);
    await expect(page.getByTestId("synapse-whatsapp")).toHaveAttribute("href", /^https:\/\/wa\.me\/5492914747102\?text=/);

    await expect(page.getByTestId("synapse-price-inmobiliaria-pro")).toHaveText("220");
    await page.getByTestId("synapse-billing-annual").click();
    await expect(page.getByTestId("synapse-price-inmobiliaria-pro")).toHaveText("176");
    await expect(page.getByTestId("synapse-price-estudio")).toHaveText("72");
    await expect(page.getByTestId("synapse-offices")).toContainText("Montevideo");

    await page.getByTestId("synapse-projects").fill("15");
    await page.getByTestId("synapse-module-kiosco").check();
    await expect(page.getByTestId("synapse-quote-total")).toHaveText("USD 295");
    await page.getByTestId("synapse-quote-request").click();
    await expect(page.getByTestId("synapse-contact-message")).toHaveValue(/Plan Desarrolladora, 15 proyecto\(s\) activo\(s\)\. Módulos: Modo kiosco táctil/);
    await expect(page.getByTestId("synapse-contact-message")).toBeInViewport();

    const form = page.getByTestId("synapse-contact-form");
    await form.getByLabel("Nombre y apellido").fill("Marta Gómez");
    await form.getByLabel("Empresa o estudio").fill("Desarrollos del Sur");
    await form.getByLabel("Email").fill("marta@example.com");
    await form.getByLabel("Teléfono o WhatsApp").fill("+54 9 291 555 0000");
    await page.getByTestId("synapse-contact-profile").selectOption("Desarrolladora");
    await form.getByRole("checkbox").check();
    const sent = page.waitForResponse((r) => r.url().endsWith("/api/v1/public/sales-inquiries") && r.request().method() === "POST");
    await page.getByTestId("synapse-contact-submit").click();
    expect((await sent).status()).toBe(201);
    await expect(page.getByTestId("synapse-contact-success")).toBeVisible();
  });

  test("@touch a 390 px el sitio no se desborda y el portal sigue a mano", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/synapse");
    await expect(page.getByTestId("synapse-portal")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
