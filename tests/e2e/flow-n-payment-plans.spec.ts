import { expect, test } from "@playwright/test";
import { ADMIN, adminLogin } from "./helpers";

test.describe("Flujo N — formas de pago", () => {
  test("la ficha calcula anticipo y cuotas con el precio de la unidad, también en inglés", async ({ page }) => {
    await page.goto("/unidades/villa-3");
    const plans = page.getByTestId("payment-plan");
    await expect(plans).toHaveCount(2);
    await expect(plans.first()).toContainText("Financiación en obra");
    await expect(plans.first()).toContainText("Anticipo 30 %");
    await expect(plans.first()).toContainText(/24 cuotas de 22\.750/);
    await expect(plans.nth(1)).toContainText(/Saldo a la entrega: 468\.000/);

    await page.getByTestId("locale-en").click();
    await expect(plans.first()).toContainText("Pay during construction");
    await expect(plans.first()).toContainText("24 installments of");
    await page.getByTestId("locale-es").click();
  });

  test("el admin crea una forma de pago, valida el anticipo y la borra", async ({ page }) => {
    await adminLogin(page);
    await page.goto(`${ADMIN}/developments`);
    await page.getByTestId("dev-row-lomas-del-faro").click();
    await page.getByTestId("tab-pagos").click();
    await expect(page.getByTestId("payment-plan-row")).toHaveCount(2);

    await page.getByTestId("payment-plan-create-open").click();
    const form = page.getByTestId("payment-plan-form");
    await form.getByTestId("payment-plan-field-name").fill("Contado E2E");
    await form.getByTestId("payment-plan-field-down").fill("101");
    await form.getByTestId("payment-plan-save").click();
    await expect(form.getByTestId("payment-plan-field-down")).toHaveAttribute("aria-invalid", "true");
    await form.getByTestId("payment-plan-field-down").fill("100");
    await form.getByTestId("payment-plan-save").click();
    await expect(page.getByTestId("payment-plan-dialog")).toHaveCount(0);
    await expect(page.getByTestId("payment-plan-row")).toHaveCount(3);
    await expect(page.getByTestId("payment-plan-row").first()).toContainText("Contado E2E");

    await page.getByTestId("payment-plan-row").first().getByTestId("payment-plan-edit").click();
    await page.getByTestId("payment-plan-delete").click();
    await page.getByTestId("payment-plan-delete-confirm").click();
    await expect(page.getByTestId("payment-plan-row")).toHaveCount(2);
  });
});
