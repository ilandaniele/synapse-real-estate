import { expect, test } from "@playwright/test";
import { adminLogin, ADMIN, API, PNG_1X1 } from "./helpers";

test.describe("Flujo T — portada de la organización con varios proyectos", () => {
  test("el visitante ve los proyectos publicados y abre otro distinto al predeterminado", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nav-proyectos").first().click();
    await expect(page).toHaveURL(/\/proyectos/);
    await expect(page.getByTestId("portfolio-name")).toHaveText("Synapse Demo Realty");
    await expect(page.getByTestId("project-lomas-del-faro")).toHaveAttribute("data-current", "true");
    const mirador = page.getByTestId("project-mirador-del-puerto");
    await expect(mirador.getByTestId("project-availability")).toContainText("1");

    await mirador.getByRole("button", { name: /Mirador del Puerto/ }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("site-name")).toContainText("Mirador del Puerto");

    await page.goto("/proyectos");
    await expect(page.getByTestId("project-mirador-del-puerto")).toHaveAttribute("data-current", "true");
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
    await page.getByTestId("org-brand-logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG_1X1 });
    await page.getByTestId("org-brand-save").click();
    await expect(page.getByTestId("org-brand-saved")).toBeVisible();
    await expect(page.getByTestId("org-brand-logo-remove")).toBeVisible();

    await page.goto("/proyectos");
    await expect(page.getByTestId("portfolio-brand")).toContainText(tagline);
    await expect(page.getByTestId("portfolio-brand")).toHaveCSS("background-color", "rgb(29, 78, 216)");
    await expect(page.getByTestId("portfolio-logo")).toBeVisible();

    await page.goto(`${ADMIN}/account`);
    await page.getByTestId("org-brand-logo-remove").click();
    await expect(page.getByTestId("org-brand-logo-remove")).toHaveCount(0);
    const portfolio = await (await page.request.get(`${API}/api/v1/public/organizations/synapse-demo`)).json();
    expect(portfolio.organization.logoUrl).toBeNull();
  });
});
