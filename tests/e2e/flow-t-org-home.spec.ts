import path from "node:path";
import { expect, test } from "@playwright/test";
import { adminLogin, ADMIN, API, PNG_1X1 } from "./helpers";

const SEED_LOGO = path.resolve(import.meta.dirname, "../../storage/demo/brand/logo.png");

test.describe("Flujo T — portada de la organización con varios proyectos", () => {
  test("el visitante ve los proyectos publicados y abre otro distinto al predeterminado", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("portfolio-name")).toHaveText("Arco Sur Construcciones");
    await expect(page.getByTestId("site-logo")).toBeVisible();
    await expect(page.getByTestId("portfolio-about")).toContainText("La empresa");
    await expect(page.getByTestId("site-footer")).toContainText("Synapse Real Estate");
    for (const category of ["MULTIFAMILY", "SINGLE_FAMILY", "TWO_FAMILY", "HOUSING_COMPLEX"]) {
      await expect(page.getByTestId(`category-${category}`)).toBeVisible();
    }
    const torre = page.getByTestId("project-edificio-7-pisos");
    await expect(torre.getByTestId("project-availability")).toContainText("3");

    await torre.getByRole("link").click();
    await expect(page).toHaveURL(/\/proyectos\/edificio-7-pisos(\?scene=[\w-]+)?$/);
    await expect(page.getByTestId("project-name")).toHaveText("Torre Los Álamos");
    await expect(page.getByTestId("project-precio")).toBeVisible();
    await expect(page.getByTestId("site-name")).toHaveAccessibleName(/Arco Sur Construcciones/);

    await page.goto("/proyectos/no-existe");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("No encontramos esta página");
  });

  test("solo el propietario edita la marca y el cambio llega a la portada", async ({ page }) => {
    await adminLogin(page, "editor@synapse.local");
    await page.goto(`${ADMIN}/account`);
    await expect(page.getByTestId("password-form")).toBeVisible();
    await expect(page.getByTestId("org-brand-form")).toHaveCount(0);

    await page.context().clearCookies();
    await adminLogin(page);
    await page.goto(`${ADMIN}/account`);
    const tagline = "Viviendas con vistas al mar y showroom 3D";
    await page.getByTestId("org-brand-tagline").fill(tagline);
    await page.getByTestId("org-brand-color").fill("#1d4ed8");
    await page.getByTestId("org-brand-accent").fill("#c2410c");
    await page.getByTestId("org-brand-heading-font").selectOption("playfair");
    await page.getByTestId("org-brand-body-font").selectOption("verdana");
    await page.getByTestId("org-brand-whatsapp").fill("+5491155550000");
    await page.getByTestId("org-brand-logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG_1X1 });
    await page.getByTestId("org-brand-save").click();
    await expect(page.getByTestId("org-brand-saved")).toBeVisible();
    await expect(page.getByTestId("org-brand-logo-remove")).toBeVisible();

    await page.goto("/");
    await expect(page.getByTestId("portfolio-brand")).toContainText(tagline);
    await expect(page.locator("html")).toHaveAttribute("style", /--color-brand: #1d4ed8/i);
    await expect(page.locator("html")).toHaveAttribute("style", /--color-accent: #c2410c/i);
    await expect(page.getByTestId("portfolio-name")).toHaveCSS("font-family", /Playfair/);
    await expect(page.locator("body")).toHaveCSS("font-family", /^Verdana/);
    await expect(page.getByTestId("hero-whatsapp")).toHaveAttribute("href", /^https:\/\/wa\.me\/5491155550000\?text=/);
    await expect(page.getByTestId("whatsapp-button")).toBeVisible();
    await expect(page.getByTestId("site-logo")).toBeVisible();

    await page.goto(`${ADMIN}/account`);
    await page.getByTestId("org-brand-logo-remove").click();
    await expect(page.getByTestId("org-brand-logo-remove")).toHaveCount(0);
    const portfolio = await (await page.request.get(`${API}/api/v1/public/organizations/synapse-demo`)).json();
    expect(portfolio.organization.logoUrl).toBeNull();

    await page.getByTestId("org-brand-logo").setInputFiles(SEED_LOGO);
    await page.getByTestId("org-brand-save").click();
    await expect(page.getByTestId("org-brand-logo-remove")).toBeVisible();

    const restore = await page.request.patch(`${API}/api/v1/admin/organization`, {
      data: { tagline: "Construimos viviendas para habitar y para invertir", brandColor: "#0f4c5c", accentColor: "#d9b46a", headingFont: "system", bodyFont: "system", whatsappNumber: null },
    });
    expect(restore.status()).toBe(200);
  });
});

test.describe("Flujo T — recorrido 3D del proyecto", () => {
  test("el proyecto con recorrido cargado muestra el botón en su página", async ({ page }) => {
    await adminLogin(page);
    const devs = await (await page.request.get(`${API}/api/v1/admin/developments`)).json();
    const dev = (Array.isArray(devs) ? devs : devs.items).find((d: { slug: string }) => d.slug === "duplex");
    const setWalkthrough = async (walkthroughUrl: string | null) => {
      expect((await page.request.patch(`${API}/api/v1/admin/developments/${dev.id}`, { data: { walkthroughUrl } })).status()).toBe(200);
      expect((await page.request.post(`${API}/api/v1/admin/developments/${dev.id}/publish`)).status()).toBe(201);
    };

    await page.goto("/proyectos/edificio-7-pisos");
    await expect(page.getByTestId("project-name")).toBeVisible();
    await expect(page.getByTestId("project-walkthrough")).toHaveCount(0);

    await setWalkthrough("/recorridos/pigue-aguado/");
    await page.goto("/proyectos/duplex");
    await expect(page.getByTestId("project-walkthrough")).toHaveAttribute("href", "/recorridos/pigue-aguado/");
    await setWalkthrough(null);
  });
});
