import { expect, test } from "@playwright/test";

test("a 360 px los proyectos de edificios entran en el ancho", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const slug of ["edificio-3-pisos", "edificio-7-pisos"]) {
    await page.goto(`/proyectos/${slug}`);
    await expect(page.locator('[data-testid^="unit-row-"]').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), slug).toBeLessThanOrEqual(0);
  }
});

test("el tour tiene un título principal para lectores de pantalla", async ({ page }) => {
  await page.goto("/tour/villa-6");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tour 360: Villa 6");
});

test("cada sitio publica su propio mapa para buscadores", async ({ request }) => {
  const synapse = { headers: { host: "www.localhost" } };
  const showroomMap = await (await request.get("/sitemap.xml")).text();
  expect(showroomMap).toContain("/masterplan</loc>");
  expect(showroomMap).not.toContain("<loc>http://www.");
  const synapseMap = await (await request.get("/sitemap.xml", synapse)).text();
  expect(synapseMap.match(/<loc>[^<]*<\/loc>/g)).toHaveLength(1);
  expect(synapseMap).toContain("<loc>http://www.");
  expect(await (await request.get("/robots.txt", synapse)).text()).toMatch(/Sitemap: http:\/\/www\..*\/sitemap\.xml/);
});
