/**
 * Verificación sin pantalla del visor con el Playwright del proyecto (paquete tests/).
 *
 *   python -m http.server 8774 --bind 127.0.0.1      (en storage/demo, con index.html copiado ahí)
 *   pnpm --dir tests exec node ../tools/tour-360/verificar.mjs ../storage/demo/tour-villa-6-360 "http://127.0.0.1:8774/index.html?villa=6"
 */
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [carpeta, URL_TOUR] = process.argv.slice(2);
if (!carpeta || !URL_TOUR) throw new Error("Uso: verificar.mjs <carpeta de la villa> <url del visor>");
const aqui = path.resolve(carpeta);
const { chromium, devices } = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../tests/package.json"))("@playwright/test");
const leerJson = async (ruta) => JSON.parse(await readFile(path.join(aqui, ruta), "utf8"));
const tour = await leerJson("tour.json");
const clips = await leerJson("clips/clips.json");
const { transiciones } = await leerJson("transiciones/transiciones.json");
const conTiles = new Set((await leerJson("tiles/variantes.json"))["calido-dia"]);
const capturas = path.join(aqui, "screenshots");
const problemas = [];
let clipBloqueado = false;
const esFallaProvocada = (texto) => clipBloqueado && /\.mp4|ERR_FAILED/.test(texto);
const anotar = (texto) => esFallaProvocada(texto) || problemas.push(texto);
const hechos = [];
const GIRO_DE_LLEGADA_MS = 1300;

const escena = (page) => page.evaluate(() => document.body.dataset.escena);
const esperarEscena = (page, id) => page.waitForFunction((esperada) => document.body.dataset.escena === esperada, id, { timeout: 5000 });
const reposo = (page) => page.waitForLoadState("networkidle").then(() => page.waitForTimeout(900));

async function abrir(browser, opciones) {
  const contexto = await browser.newContext(opciones);
  const page = await contexto.newPage();
  page.on("console", (mensaje) => mensaje.type() === "error" && anotar(`consola: ${mensaje.text()}`));
  page.on("pageerror", (error) => problemas.push(`excepción: ${error.message}`));
  page.on("requestfailed", (pedido) => anotar(`pedido fallido (${pedido.failure()?.errorText}): ${pedido.url()}`));
  page.on("response", (respuesta) => respuesta.status() >= 400 && problemas.push(`HTTP ${respuesta.status()}: ${respuesta.url()}`));
  await page.goto(URL_TOUR);
  await esperarEscena(page, tour.locales[0].id);
  return { contexto, page };
}

async function probarBotones(page, activar) {
  for (const local of [...tour.locales].reverse()) {
    await activar(page.locator(`#ambientes button[data-local="${local.id}"]`));
    await esperarEscena(page, local.id);
  }
  hechos.push(`${tour.locales.length} botones de habitación`);
}

async function probarPlano(page, activar) {
  const conZona = tour.locales.filter((local) => local.rect);
  for (const local of conZona) {
    await activar(page.locator(`#mapa [data-local="${local.id}"]`));
    await esperarEscena(page, local.id);
  }
  hechos.push(`${conZona.length} zonas del mini-plano`);
}

async function probarSaltos(page, activar, conCaptura) {
  let cantidad = 0;
  for (const local of tour.locales) {
    const destinos = tour.conexiones.filter((c) => c.a === local.id || c.b === local.id).map((c) => (c.a === local.id ? c.b : c.a)).filter((id) => conTiles.has(id));
    for (const destino of destinos) {
      await page.locator(`#ambientes button[data-local="${local.id}"]`).click();
      await esperarEscena(page, local.id);
      const boton = await mirarHacia(page, destino);
      if (conCaptura) {
        await reposo(page);
        await page.screenshot({ path: path.join(capturas, "saltos", `${local.id}-a-${destino}.jpg`), quality: 80 });
      }
      await activar(boton);
      await esperarEscena(page, destino);
      await page.waitForTimeout(GIRO_DE_LLEGADA_MS);
      cantidad += 1;
    }
  }
  hechos.push(`${cantidad} hotspots`);
}

/** Gira la vista hacia cada hotspot que lleva a `destino` y devuelve el que queda visible en la escena actual. */
async function mirarHacia(page, destino) {
  const candidatos = page.locator(`.salto[data-destino="${destino}"]`);
  for (let i = 0; i < (await candidatos.count()); i += 1) {
    const boton = candidatos.nth(i);
    await boton.evaluate((b) => window.tour360.vista().setParameters({ yaw: Number(b.dataset.yaw), pitch: Number(b.dataset.pitch) }));
    await page.waitForTimeout(250);
    if (await boton.isVisible()) return boton;
  }
  throw new Error(`No hay hotspot visible hacia ${destino} desde ${await escena(page)}`);
}

/** Con un clip presente: se reproduce mudo al saltar por hotspot, «Saltar» lo corta, y si el video falla el salto es directo. */
async function probarClips(page) {
  const transicion = transiciones.find((t) => clips.includes(`${t.from}__${t.to}.mp4`));
  if (!transicion) return hechos.push("sin clips: saltos directos");
  const capa = page.locator("#clip.visible");
  const volverAlOrigen = async () => {
    await page.locator(`#ambientes button[data-local="${transicion.from}"]`).click();
    await esperarEscena(page, transicion.from);
    await capa.waitFor({ state: "hidden" });
  };
  const llegoConVistaDelClip = async () => {
    await esperarEscena(page, transicion.to);
    const yaw = await page.evaluate(() => window.tour360.vista().yaw());
    assert.ok(Math.abs(yaw - transicion.yaw) < 1e-3, `yaw de llegada ${yaw}, se esperaba ${transicion.yaw}`);
    await capa.waitFor({ state: "hidden" });
  };

  await volverAlOrigen();
  await (await mirarHacia(page, transicion.to)).click();
  await page.waitForFunction(() => {
    const video = document.querySelector("#clip.visible video");
    return video && video.muted && video.playsInline && !video.paused && video.currentTime > 0;
  });
  assert.equal(await escena(page), transicion.from, "la escena cambió antes de terminar el clip");
  await page.screenshot({ path: path.join(capturas, "clip.jpg"), quality: 85 });
  await llegoConVistaDelClip();

  await volverAlOrigen();
  await page.locator(`#mapa [data-local="${transicion.to}"]`).click();
  await capa.waitFor();
  await page.locator("#saltar").click();
  await llegoConVistaDelClip();

  await volverAlOrigen();
  clipBloqueado = true;
  await page.route("**/clips/*.mp4", (ruta) => ruta.abort());
  await page.locator(`#ambientes button[data-local="${transicion.to}"]`).click();
  await esperarEscena(page, transicion.to);
  await capa.waitFor({ state: "hidden" });
  await page.unroute("**/clips/*.mp4");
  clipBloqueado = false;
  hechos.push(`clip ${transicion.from} → ${transicion.to}: reproducción muda por hotspot, «Saltar» y falla con salto directo`);
}

async function probarArrastre(page) {
  const yaw = () => page.evaluate(() => window.tour360.vista().yaw());
  const antes = await yaw();
  await page.mouse.move(700, 500);
  await page.mouse.down();
  await page.mouse.move(400, 500, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  assert.notEqual(await yaw(), antes, "arrastrar no giró la vista");
  hechos.push("arrastre con mouse");
}

async function probarPinch(contexto, page) {
  const cdp = await contexto.newCDPSession(page);
  const fov = () => page.evaluate(() => window.tour360.vista().fov());
  const antes = await fov();
  await cdp.send("Input.synthesizePinchGesture", { x: 200, y: 380, scaleFactor: 2, relativeSpeed: 400, gestureSourceType: "touch" });
  await page.waitForTimeout(500);
  assert.ok((await fov()) < antes, "el pinch no acercó la vista");
  hechos.push("pinch táctil");
}

async function escritorio(browser) {
  const { contexto, page } = await abrir(browser, { viewport: { width: 1920, height: 1080 } });
  for (const local of tour.locales) {
    await page.locator(`#ambientes button[data-local="${local.id}"]`).click();
    await esperarEscena(page, local.id);
    await reposo(page);
    await page.screenshot({ path: path.join(capturas, `${local.id}.jpg`), quality: 85 });
  }
  const clic = (objetivo) => objetivo.click();
  await probarBotones(page, clic);
  await probarPlano(page, clic);
  await probarSaltos(page, clic, true);
  await probarArrastre(page);
  await probarClips(page);
  assert.equal(await page.locator("a.contacto").getAttribute("href"), `mailto:contacto@example.com?subject=${encodeURIComponent(`Consulta por ${tour.nombre}`)}`);
  await page.locator("footer summary").click();
  assert.ok(await page.getByText("licencia CC0").isVisible(), "los créditos CC0 no se ven");
  hechos.push("contacto mailto y créditos CC0");
  await contexto.close();
}

async function celular(browser) {
  const { contexto, page } = await abrir(browser, { ...devices["Pixel 7"] });
  const toque = (objetivo) => objetivo.tap();
  await reposo(page);
  await page.screenshot({ path: path.join(capturas, "celular.jpg"), quality: 85 });
  await probarBotones(page, async (boton) => { await boton.scrollIntoViewIfNeeded(); await boton.tap(); });
  await page.locator("#plano summary").tap();
  await probarPlano(page, toque);
  await reposo(page);
  await page.screenshot({ path: path.join(capturas, "celular-plano.jpg"), quality: 85 });
  await page.locator("#plano summary").tap();
  await probarSaltos(page, toque, false);
  await probarPinch(contexto, page);
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(desborde, false, "hay desborde horizontal en celular");
  await contexto.close();
}

await mkdir(path.join(capturas, "saltos"), { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio"] });
try {
  await escritorio(browser);
  hechos.push("— celular —");
  await celular(browser);
} finally {
  await browser.close();
}
console.log("Verificado:", hechos.join("; "));
if (problemas.length) {
  console.error("Problemas:\n" + problemas.join("\n"));
  process.exit(1);
}
console.log("Sin errores de consola ni pedidos fallidos.");
