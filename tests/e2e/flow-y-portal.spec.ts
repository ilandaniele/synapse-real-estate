import { expect, test } from "@playwright/test";
import { ADMIN, API, adminLogin } from "./helpers";

test.describe("Flujo Y — portal para usuarios", () => {
  test("el cliente ve todas sus propiedades, los mensajes por propiedad y abre su sitio de ventas", async ({ page, request }) => {
    const lead = await request.post(`${API}/api/v1/public/leads`, {
      data: { developmentSlug: "lomas-del-faro", name: "Portal Prueba", email: "portal@example.com", message: "Consulta general del portal", consent: true },
    });
    expect(lead.status()).toBe(201);

    await adminLogin(page);
    await expect(page.getByTestId("nav-sales-site")).toHaveAttribute("href", "http://localhost:3000");
    await expect(page.getByTestId("nav-sales-site")).toHaveAttribute("target", "_blank");

    await page.getByTestId("nav-properties").click();
    const list = page.getByTestId("properties-list");
    await expect(list.locator("details").first()).toHaveAttribute("open", "");
    const lomas = page.getByTestId("properties-lomas-del-faro");
    if (!(await lomas.evaluate((d) => (d as HTMLDetailsElement).open))) await lomas.locator("summary").click();
    await expect(lomas.getByTestId("unit-row-V7")).toBeVisible();
    await expect(page.getByTestId("properties-sync-lomas-del-faro")).toContainText("se publican solos");

    const unitStatus = async (code: string) => {
      const manifest = await (await request.get(`${API}/api/v1/public/developments/lomas-del-faro/manifest`)).json();
      return manifest.units.find((u: { code: string }) => u.code === code).status;
    };
    const code = (await lomas.locator('tr[data-status="AVAILABLE"]').first().getAttribute("data-testid"))!.replace("unit-row-", "");
    for (const status of ["RESERVED", "AVAILABLE"]) {
      await lomas.getByTestId(`unit-edit-${code}`).click();
      await page.getByTestId("unit-status-select").selectOption(status);
      await page.getByTestId("unit-status-save").click();
      await expect(page.getByTestId("unit-status-ok")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("properties-published-lomas-del-faro")).toBeVisible();
      await expect.poll(() => unitStatus(code)).toBe(status);
    }

    const closed = page.getByTestId((await list.locator("details:not([open])").first().getAttribute("data-testid"))!);
    await closed.locator("summary").click();
    await expect(closed.getByTestId("unit-create-open")).toBeVisible();

    await page.getByTestId("nav-messages").click();
    const general = page.getByTestId("messages-group-general").first();
    await general.locator("summary").click();
    await expect(general.getByTestId("message-item").filter({ hasText: "portal@example.com" })).toContainText("Consulta general del portal");
  });
});
