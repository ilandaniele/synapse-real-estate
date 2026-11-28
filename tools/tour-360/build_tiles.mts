/**
 * Corta cada panorama de panos/<variante>/ en tiles de cubo para Marzipano con packages/cubemap.
 * Saltea los que ya tienen tiles y escribe tiles/tiles.json (niveles) y tiles/variantes.json (nodos listos por variante).
 *
 *   pnpm exec tsx tools/tour-360/build_tiles.mts storage/demo/tour-villa-6-360   (desde la raíz del repo)
 */
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { TILE_SIZE, buildCubeTiles, cubeLevels, decodeEquirect } from "../../packages/cubemap/src/index";

if (!process.argv[2]) throw new Error("Falta la carpeta de la villa");
const aqui = path.resolve(process.argv[2]);
const panos = path.join(aqui, "panos");
const tiles = path.join(aqui, "tiles");
const NIVELES = [512, 1024, 2048];

const existe = (ruta: string) => access(ruta).then(() => true, () => false);

async function cortar(variante: string, nodo: string) {
  const destino = path.join(tiles, variante, nodo);
  if (await existe(path.join(destino, "preview.jpg"))) return;
  const origen = await decodeEquirect(await readFile(path.join(panos, variante, `${nodo}.jpg`)));
  if (cubeLevels(origen.width).join() !== NIVELES.join()) throw new Error(`${variante}/${nodo}: ${origen.width} px no llega a caras de 2048`);
  await buildCubeTiles(origen, async (clave, datos) => {
    const salida = path.join(destino, clave);
    await mkdir(path.dirname(salida), { recursive: true });
    await writeFile(salida, datos);
  });
  console.log(`tiles de ${variante}/${nodo} listos`);
}

const variantes: Record<string, string[]> = {};
for (const variante of await readdir(panos)) {
  const nodos = (await readdir(path.join(panos, variante))).filter((n) => n.endsWith(".jpg")).map((n) => path.parse(n).name);
  for (const nodo of nodos) await cortar(variante, nodo);
  variantes[variante] = nodos;
}
await writeFile(path.join(tiles, "tiles.json"), JSON.stringify({ tileSize: TILE_SIZE, faceSizes: NIVELES }));
await writeFile(path.join(tiles, "variantes.json"), JSON.stringify(variantes));
