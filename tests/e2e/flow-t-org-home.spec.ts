import { expect, test } from "@playwright/test";
import { adminLogin, ADMIN, API, PNG_1X1 } from "./helpers";

test.describe("Flujo T — portada de la organización con varios proyectos", () => {
  test("el visitante ve los proyectos publicados y abre otro distinto al predeterminado", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("portfolio-name")).toHaveText("Arco Sur Construcciones");
    await expect(page.getByTestId("portfolio-logo")).toBeVisible();
    await page.getByTestId("nav-proyectos").first().click();
    await expect(page).toHaveURL(/\/proyectos/);
    for (const category of ["MULTIFAMILY", "SINGLE_FAMILY", "TWO_FAMILY", "HOUSING_COMPLEX"]) {
      await expect(page.getByTestId(`category-${category}`)).toBeVisible();
    }
    const torre = page.getByTestId("project-edificio-7-pisos");
    await expect(torre.getByTestId("project-availability")).toContainText("3");

    await torre.getByRole("link").click();
    await expect(page).toHaveURL(/\/proyectos\/edificio-7-pisos(\?scene=[\w-]+)?$/);
    await expect(page.getByTestId("project-name")).toHaveText("Torre Los Álamos");
    await expect(page.getByTestId("project-precio")).toBeVisible();
    await expect(page.getByTestId("site-name")).toContainText("Arco Sur Construcciones");

    await page.goto("/proyectos/no-existe");
    await expect(page.getByText(/no encontrado|no existe/i).first()).toBeVisible();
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

    await page.goto("/");
    await expect(page.getByTestId("portfolio-brand")).toContainText(tagline);
    await expect(page.getByTestId("portfolio")).toHaveAttribute("style", /#1d4ed8/i);
    await expect(page.getByTestId("portfolio-logo")).toBeVisible();

    await page.goto(`${ADMIN}/account`);
    await page.getByTestId("org-brand-logo-remove").click();
    await expect(page.getByTestId("org-brand-logo-remove")).toHaveCount(0);
    const portfolio = await (await page.request.get(`${API}/api/v1/public/organizations/synapse-demo`)).json();
    expect(portfolio.organization.logoUrl).toBeNull();
  });
});
