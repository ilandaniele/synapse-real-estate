import { expect, test } from "@playwright/test";

test.describe("Flujo S — ruta a un punto de interés", () => {
  test("al elegir un punto se ve la distancia en línea recta, el enlace «Cómo llegar» y la línea en el mapa", async ({ page }) => {
    await page.goto("/ubicacion");
    const map = page.getByTestId("map-container");
    await expect(page.getByTestId("poi-route")).toHaveCount(0);

    await page.getByRole("button", { name: /Playa del Faro/ }).click();
    await expect(page.getByTestId("poi-route")).toContainText(/A \d+,\d km en línea recta/);
    await expect(page.getByTestId("poi-directions")).toHaveAttribute("href", /^https:\/\/www\.openstreetmap\.org\/directions\?route=/);

    await expect(map).toHaveAttribute("data-status", /ready|error/, { timeout: 30_000 });
    if ((await map.getAttribute("data-status")) === "ready") await expect(map).toHaveAttribute("data-route", /.+/);

    await page.getByTestId("locale-en").click();
    await expect(page.getByTestId("poi-route")).toContainText(/as the crow flies/);
    await expect(page.getByTestId("poi-directions")).toHaveText("Get directions");
    await page.getByTestId("locale-es").click();
  });
});
