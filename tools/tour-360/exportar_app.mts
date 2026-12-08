/**
 * Exporta el tour de una villa al formato que siembra la app (apps/api/src/seed/tours.ts):
 * app/tour.json con escenas y hotspots, app/plano.svg, miniaturas y previews de la variante calido-dia.
 * Si existe app/plano.jpg (render_planta.py, que usa floorPlan.encuadre) el plano apunta a esa imagen.
 * Con otra variante escribe en app-<variante>/.
 *
 *   pnpm exec tsx tools/tour-360/exportar_app.mts storage/demo/tour-villa-6-360 [variante]   (desde la raíz del repo)
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

type Punto = [number, number];
type Rect = [number, number, number, number];
interface Nivel { nombre: string; h: number; planoDx?: number }
interface Local { id: string; nombre: string; rect?: Rect; piso?: string; camara: Punto; mira: number[]; nivel?: number; altura?: number }
interface Paso { id: string; local: string; nombre?: string; camara: Punto; mira: number[]; altura?: number }
interface Conexion { a: string; b: string; punto?: Punto; alto?: number; via?: Record<string, Punto> }
interface Tour { nombre: string; alturaCamara: number; lote: Rect; piscina?: Rect; deck?: Rect[]; niveles?: Nivel[]; locales: Local[]; pasos: Paso[]; conexiones: Conexion[] }
interface Nodo { id: string; local: string; nombre: string; camara: Punto; mira: number[]; altura: number; nivel?: number }

const FOV = (85 * Math.PI) / 180;
const PX_POR_METRO = 40;
const MARGEN = 0.6;
const PREVIEW = { width: 1024, height: 512 };
const MINIATURA = { width: 320, height: 180 };

const sharp = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../packages/cubemap/package.json"))("sharp");
if (!process.argv[2]) throw new Error("Falta la carpeta de la villa");
const aqui = path.resolve(process.argv[2]);
const VARIANTE = process.argv[3] ?? "calido-dia";
const SALIDA = VARIANTE === "calido-dia" ? "app" : `app-${VARIANTE}`;
const leerJson = async (ruta: string) => JSON.parse(await readFile(path.join(aqui, ruta), "utf8"));
const tour: Tour = await leerJson("tour.json");
const { tileSize, faceSizes } = await leerJson("tiles/tiles.json");
const conTiles = new Set<string>((await leerJson("tiles/variantes.json"))[VARIANTE]);

const niveles: Nivel[] = tour.niveles ?? [{ nombre: "Planta baja", h: 0 }];
const desplazamiento = (nivel = 0) => niveles[nivel].planoDx ?? 0;
const enPlano = ([x, z]: Punto, nivel?: number): Punto => [x + desplazamiento(nivel), z];
const rectEnPlano = ([a, b, c, d]: Rect, nivel?: number): Rect => [a + desplazamiento(nivel), b + desplazamiento(nivel), c, d];
const lotes = niveles.map((_, nivel) => rectEnPlano(tour.lote, nivel));

const redondear = (valor: number) => Math.trunc(valor * 1e4) / 1e4;
const slugDe = (id: string) => id.replaceAll("_", "-");

function direccion(camara: Punto, punto: number[], alturaCamara: number, alturaPunto: number) {
  const dx = punto[0] - camara[0];
  const dz = punto[1] - camara[1];
  return { yaw: redondear(Math.atan2(dx, -dz)), pitch: redondear(Math.atan2(alturaCamara - alturaPunto, Math.hypot(dx, dz))) };
}

function nodosDe(): Nodo[] {
  const alturaDe = (l: Local) => (l.nivel === undefined ? tour.alturaCamara : l.altura ?? niveles[l.nivel].h + tour.alturaCamara);
  const locales = tour.locales.map((l) => ({ ...l, local: l.id, altura: alturaDe(l) }));
  const porLocal = Object.fromEntries(locales.map((l) => [l.id, l]));
  const pasos = tour.pasos.map((p) => ({ ...porLocal[p.local], ...p, nombre: p.nombre ?? porLocal[p.local].nombre, altura: p.altura ?? porLocal[p.local].altura }));
  return [...locales, ...pasos].filter((n) => conTiles.has(n.id));
}

function hotspotsDe(nodo: Nodo, porId: Map<string, Nodo>) {
  return tour.conexiones.flatMap((c) => {
    const otro = c.a === nodo.id ? c.b : c.b === nodo.id ? c.a : null;
    const destino = otro ? porId.get(otro) : undefined;
    if (!destino) return [];
    const punto = c.via?.[nodo.id] ?? c.punto ?? destino.camara;
    return [{ label: destino.nombre, targetSlug: slugDe(destino.id), ...direccion(nodo.camara, punto, nodo.altura, c.alto ?? niveles[destino.nivel ?? 0].h) }];
  });
}

function encuadre(nodos: Nodo[]) {
  const puntos = nodos.map((n) => enPlano(n.camara, n.nivel));
  const xs = [...lotes.flatMap(([a, b]) => [a, b]), ...puntos.map((p) => p[0])];
  const zs = [...lotes.flatMap(([, , c, d]) => [c, d]), ...puntos.map((p) => p[1])];
  const x0 = Math.min(...xs) - MARGEN;
  const z0 = Math.min(...zs) - MARGEN;
  return { x0, z0, ancho: Math.max(...xs) + MARGEN - x0, alto: Math.max(...zs) + MARGEN - z0 };
}

function planoSvg(nodos: Nodo[], { x0, z0, ancho, alto }: ReturnType<typeof encuadre>) {
  const rect = ([a, b, c, d]: Rect, estilo: string) => `<rect x="${a}" y="${c}" width="${b - a}" height="${d - c}" ${estilo}/>`;
  const conNodo = tour.locales.filter((l) => l.rect && nodos.some((n) => n.id === l.id));
  const locales = conNodo.map((l) => {
    const zona = rectEnPlano(l.rect!, l.nivel);
    const [a, b, c, d] = zona;
    const interior = Boolean(l.piso);
    const fondo = interior ? 'fill="#f6f1e7" stroke="#5b5348" stroke-width="0.12"' : 'fill="none" stroke="#5b5348" stroke-width="0.05" stroke-dasharray="0.3 0.2"';
    return `${rect(zona, fondo)}<text x="${(a + b) / 2}" y="${(c + d) / 2 + 0.25}" text-anchor="middle" font-size="0.7" font-family="sans-serif" fill="#3a342c">${l.nombre}</text>`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${z0} ${ancho} ${alto}" width="${Math.round(ancho * PX_POR_METRO)}" height="${Math.round(alto * PX_POR_METRO)}">`,
    ...lotes.map((l) => rect(l, 'fill="#c9d8b0"')),
    ...(niveles.length > 1 ? niveles.map((n, i) => `<text x="${(lotes[i][0] + lotes[i][1]) / 2}" y="${lotes[i][2] + 0.9}" text-anchor="middle" font-size="0.8" font-family="sans-serif" fill="#3a342c">${n.nombre}</text>`) : []),
    ...(tour.deck ?? []).map((d) => rect(d, 'fill="#d8c3a0"')),
    ...(tour.piscina ? [rect(tour.piscina, 'fill="#8cc7dd" rx="0.2"')] : []),
    ...locales,
    "</svg>",
  ].join("\n");
}

async function imagenes(nodo: Nodo, yaw: number) {
  const origen = sharp(path.join(aqui, "panos", VARIANTE, `${nodo.id}.jpg`));
  const { width, height } = await origen.metadata();
  const recorteAncho = Math.round(width / 4);
  const recorteAlto = Math.round((recorteAncho * MINIATURA.height) / MINIATURA.width);
  const centro = Math.round((0.5 + yaw / (2 * Math.PI)) * width);
  const left = Math.min(Math.max(centro - recorteAncho / 2, 0), width - recorteAncho);
  const slug = slugDe(nodo.id);
  await Promise.all([
    origen.clone().resize(PREVIEW).jpeg({ quality: 80 }).toFile(path.join(aqui, SALIDA, "previews", `${slug}.jpg`)),
    origen.clone().extract({ left: Math.round(left), top: Math.round((height - recorteAlto) / 2), width: recorteAncho, height: recorteAlto }).resize(MINIATURA).jpeg({ quality: 80 }).toFile(path.join(aqui, SALIDA, "thumbs", `${slug}.jpg`)),
  ]);
}

const nodos = nodosDe();
const porId = new Map(nodos.map((n) => [n.id, n]));
const marco = encuadre(nodos);
await Promise.all(["previews", "thumbs"].map((carpeta) => mkdir(path.join(aqui, SALIDA, carpeta), { recursive: true })));
const escenas = [];
for (const nodo of nodos) {
  const vista = direccion(nodo.camara, nodo.mira, nodo.altura, nodo.mira[2] ?? nodo.altura);
  await imagenes(nodo, vista.yaw);
  const slug = slugDe(nodo.id);
  escenas.push({
    slug,
    name: nodo.nombre,
    panorama: `panos/${VARIANTE}/${nodo.id}.jpg`,
    preview: `${SALIDA}/previews/${slug}.jpg`,
    thumbnail: `${SALIDA}/thumbs/${slug}.jpg`,
    tiles: { path: `tiles/${VARIANTE}/${nodo.id}`, tileSize, faceSizes },
    initialView: { ...vista, fov: redondear(FOV) },
    floorPlanPoint: { x: redondear((enPlano(nodo.camara, nodo.nivel)[0] - marco.x0) / marco.ancho), y: redondear((nodo.camara[1] - marco.z0) / marco.alto) },
    hotspots: hotspotsDe(nodo, porId),
  });
}
const svg = planoSvg(nodos, marco);
await writeFile(path.join(aqui, SALIDA, "plano.svg"), svg);
const imagen = existsSync(path.join(aqui, SALIDA, "plano.jpg")) ? "plano.jpg" : "plano.svg";
const floorPlan = { name: `${tour.nombre} · ${niveles.map((n) => n.nombre).join(" y ")}`, image: `${SALIDA}/${imagen}`, encuadre: marco, width: Math.round(marco.ancho * PX_POR_METRO), height: Math.round(marco.alto * PX_POR_METRO) };
await writeFile(path.join(aqui, SALIDA, "tour.json"), JSON.stringify({ floorPlan, scenes: escenas }, null, 2));
console.log(`${tour.nombre} (${VARIANTE}): ${escenas.length} escenas, ${escenas.reduce((n, e) => n + e.hotspots.length, 0)} hotspots`);
