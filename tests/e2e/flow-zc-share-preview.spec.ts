import { expect, test, type APIRequestContext } from "@playwright/test";
import { URLS } from "../playwright.config";

const WHATSAPP = { "user-agent": "WhatsApp/2.23.20.0", "accept-language": "es" };

async function sharePreview(request: APIRequestContext, path: string) {
  const res = await request.get(`${URLS.SHOWROOM}${path}`, { headers: WHATSAPP });
  const html = await res.text();
  const attribute = (pattern: RegExp) => html.match(pattern)?.[1]?.replaceAll("&amp;", "&") ?? null;
  return {
    status: res.status(),
    title: attribute(/<title>([^<]*)<\/title>/),
    description: attribute(/<meta name="description" content="([^"]*)"/),
    ogTitle: attribute(/<meta property="og:title" content="([^"]*)"/),
    image: attribute(/<meta property="og:image" content="([^"]*)"/),
    canonical: attribute(/<link rel="canonical" href="([^"]*)"/),
  };
}

test.describe("Flujo ZC — vista previa al compartir un enlace", () => {
  test("una villa y su tour se comparten con su nombre, sus datos y una foto que abre", async ({ request }) => {
    for (const path of ["/unidades/villa-6", "/tour/villa-6"]) {
      const preview = await sharePreview(request, path);
      expect(preview.status).toBe(200);
      expect(preview.title).toContain("Villa 6 · Lomas del Faro");
      expect(preview.ogTitle).toContain("Villa 6");
      expect(preview.description).toContain("4 dormitorios");
      const photo = await request.get(preview.image!);
      expect(photo.status()).toBe(200);
      expect(photo.headers()["content-type"]).toContain("image/");
    }
  });

  test("un proyecto, el masterplan y el inicio tienen su propio título y foto", async ({ request }) => {
    const project = await sharePreview(request, "/proyectos/duplex");
    expect(project.title).toContain("Dúplex Las Acacias");
    const { development } = await (await request.get(`${URLS.API}/api/v1/public/developments/duplex/manifest`)).json();
    expect(project.image).toBe(new URL(development.heroImageUrl, URLS.API).href);

    const masterplan = await sharePreview(request, "/masterplan?proyecto=duplex");
    expect(masterplan.ogTitle).toContain("Dúplex Las Acacias");

    const home = await sharePreview(request, "/");
    expect(home.title).not.toBe("Showroom inmobiliario");
    expect(home.image).toMatch(/^http/);

    const contact = await sharePreview(request, "/contacto");
    expect(contact.title).toMatch(/^Contacto · /);
    expect(contact.ogTitle).toMatch(/^Contacto/);
  });

  test("una unidad de otro proyecto conserva el proyecto en su dirección principal", async ({ request }) => {
    const preview = await sharePreview(request, "/unidades/duplex-a");
    expect(preview.title).toContain("Dúplex Las Acacias");
    expect(preview.canonical).toBe(`${URLS.SHOWROOM}/unidades/duplex-a?proyecto=duplex`);
  });

  test("un nombre de unidad repetido en varios proyectos no se atribuye a ninguno", async ({ request }) => {
    const preview = await sharePreview(request, "/unidades/casa-1");
    expect(preview.status).toBe(200);
    expect(preview.title).not.toContain("Casa 1");
  });

  test("lo que no existe responde 404 con una página que ofrece volver", async ({ page, request }) => {
    for (const path of ["/unidades/no-existe", "/tour/no-existe", "/proyectos/no-existe", "/unidades/villa-6?proyecto=duplex"]) {
      expect((await sharePreview(request, path)).status, path).toBe(404);
    }
    await page.goto("/unidades/no-existe");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("No encontramos esta página");
    await page.getByTestId("not-found-home").click();
    await expect(page).toHaveURL(`${URLS.SHOWROOM}/`);
  });

  test("la página de Synapse se comparte con foto", async ({ request }) => {
    const preview = await sharePreview(request, "/synapse");
    expect(preview.ogTitle).toContain("Synapse Real Estate");
    expect((await request.get(preview.image!)).status()).toBe(200);
  });

  test("al navegar dentro del sitio el título acompaña a la página", async ({ page }) => {
    await page.goto("/unidades");
    await expect(page).toHaveTitle(/^Unidades · /);
    await page.getByTestId("nav-contacto").click();
    await expect(page).toHaveTitle(/^Contacto · /);
  });
});
