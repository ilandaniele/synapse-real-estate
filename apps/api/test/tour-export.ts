import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Writes a two-room `<folder>/<app>/tour.json` like tools/tour-360/exportar_app.mts does. */
export function exportedTour(demoDir: string, folder: string, villa: string, app = "app") {
  const scene = (slug: string, target: string) => ({
    slug,
    name: slug,
    panorama: `panos/${slug}.jpg`,
    preview: `${app}/previews/${slug}.jpg`,
    thumbnail: `${app}/thumbs/${slug}.jpg`,
    tiles: { path: `tiles/${slug}`, tileSize: 512, faceSizes: [512] },
    initialView: { yaw: 0, pitch: 0, fov: 1.4 },
    floorPlanPoint: { x: 0.5, y: 0.5 },
    hotspots: [{ label: target, targetSlug: target, yaw: 1, pitch: 0 }],
  });
  mkdirSync(path.join(demoDir, folder, app), { recursive: true });
  const tour = { floorPlan: { name: `${villa} · Planta baja`, image: `${app}/plano.svg`, encuadre: { x0: -0.6, z0: -0.6, ancho: 20, alto: 15 }, width: 800, height: 600 }, scenes: [scene("living", "cocina"), scene("cocina", "living")] };
  writeFileSync(path.join(demoDir, folder, app, "tour.json"), JSON.stringify(tour));
}
