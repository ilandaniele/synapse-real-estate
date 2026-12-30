import { expect, test } from "@playwright/test";
import { linkFromMailpit } from "./helpers";
import { URLS } from "../playwright.config";

const PASSWORD = "comprador-password-123";
const NEW_PASSWORD = "comprador-password-456";

test.describe("Flujo ZF — recuperar la contraseña de comprador", () => {
  test("pedir el enlace no revela si la cuenta existe", async ({ page }) => {
    await page.goto("/cuenta");
    await page.getByTestId("buyer-forgot").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Recuperar contraseña");
    await page.getByTestId("buyer-forgot-submit").click();
    await expect(page.getByText("Escribe un email válido.")).toBeVisible();
    await page.getByTestId("buyer-email").fill("nadie@example.test");
    await page.getByTestId("buyer-forgot-submit").click();
    await expect(page.getByTestId("buyer-forgot-sent")).toContainText("Si existe una cuenta");
  });

  test("un enlace vencido o sin código ofrece pedir otro", async ({ page }) => {
    await page.goto(`/cuenta/nueva-contrasena#token=${"x".repeat(43)}`);
    await expect(page).toHaveURL(/\/cuenta\/nueva-contrasena$/);
    await page.getByTestId("buyer-password").fill("corta");
    await page.getByTestId("buyer-reset-submit").click();
    await expect(page.getByText("al menos 12 caracteres")).toBeVisible();
    await page.getByTestId("buyer-password").fill(NEW_PASSWORD);
    await page.getByTestId("buyer-reset-submit").click();
    await expect(page.getByTestId("buyer-error")).toContainText("ya venció");
    await page.getByTestId("buyer-ask-new-link").click();
    await expect(page).toHaveURL(/\/cuenta\/recuperar$/);

    await page.goto("/cuenta/nueva-contrasena");
    await expect(page.getByTestId("buyer-error")).toBeVisible();
    await expect(page.getByTestId("buyer-reset-submit")).toHaveCount(0);
  });

  test("cambiar la contraseña con el enlace del email e ingresar", async ({ page }) => {
    test.skip(!process.env.E2E_SMTP_URL, "E2E_SMTP_URL not set: Mailpit flow skipped");
    const email = `olvido.${Date.now()}@example.test`;
    const registered = await page.request.post(`${URLS.API}/api/v1/buyer/register`, { data: { name: "Olvido E2E", email, password: PASSWORD } });
    expect(registered.status()).toBe(201);
    await page.context().clearCookies();

    await page.goto("/cuenta/recuperar");
    await page.getByTestId("buyer-email").fill(email);
    await page.getByTestId("buyer-forgot-submit").click();
    await expect(page.getByTestId("buyer-forgot-sent")).toBeVisible();

    await page.goto(await linkFromMailpit(email, `${URLS.SHOWROOM}/cuenta/nueva-contrasena`));
    await page.getByTestId("buyer-password").fill(NEW_PASSWORD);
    await page.getByTestId("buyer-reset-submit").click();
    await expect(page.getByTestId("buyer-reset-done")).toBeVisible();
    await page.getByRole("link", { name: "Ingresar", exact: true }).click();
    await page.getByTestId("buyer-email").fill(email);
    await page.getByTestId("buyer-password").fill(NEW_PASSWORD);
    await page.getByTestId("buyer-submit").click();
    await expect(page.getByTestId("buyer-greeting")).toContainText("Olvido E2E");
  });
});
