import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { demoTours } from "../src/seed/tours";

function exportedTour(demoDir: string, folder: string, villa: string, app = "app") {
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
  const tour = { floorPlan: { name: `${villa} · Planta baja`, image: `${app}/plano.svg`, width: 800, height: 600 }, scenes: [scene("living", "cocina"), scene("cocina", "living")] };
  writeFileSync(path.join(demoDir, folder, app, "tour.json"), JSON.stringify(tour));
}

describe("demoTours", () => {
  it("shares each exported tour with the villas of the same typology", () => {
    const demoDir = mkdtempSync(path.join(tmpdir(), "tours-"));
    exportedTour(demoDir, "tour-villa-6-360", "Villa 6");
    exportedTour(demoDir, "tour-villa-2-360", "Villa 2");
    exportedTour(demoDir, "tour-villa-7-360", "Villa 7");

    const tours = demoTours(demoDir, new Map(), true);

    expect(tours.map((t) => t.unitCode)).toEqual(["V6", "V3", "V4", "V5", "V2", "V1", "V7", "V8"]);
    expect(tours.find((t) => t.unitCode === "V8")!.floorPlan).toMatchObject({ name: "Villa 8 · Planta baja", imagePath: "demo/tour-villa-7-360/app/plano.svg" });
    const v3 = tours.find((t) => t.unitCode === "V3")!;
    expect(v3.floorPlan).toMatchObject({ name: "Villa 3 · Planta baja", imagePath: "demo/tour-villa-6-360/app/plano.svg" });
    expect(v3.scenes.map((s) => s.slug)).toEqual(["v3-living", "v3-cocina"]);
    expect(v3.scenes[0]!.hotspots[0]!.targetSlug).toBe("v3-cocina");
    expect(v3.scenes[0]!.variants).toEqual([]);
  });

  it("adds the exported material styles of Villa 6 as variants of each room", () => {
    const demoDir = mkdtempSync(path.join(tmpdir(), "tours-"));
    exportedTour(demoDir, "tour-villa-6-360", "Villa 6");
    exportedTour(demoDir, "tour-villa-6-360", "Villa 6", "app-mediterraneo-dia");

    const v6 = demoTours(demoDir, new Map(), true).find((t) => t.unitCode === "V6")!;

    expect(v6.scenes[0]!.variants).toEqual([
      expect.objectContaining({ slug: "v6-living-mediterraneo-dia", label: "Mediterráneo", previewPath: "demo/tour-villa-6-360/app-mediterraneo-dia/previews/living.jpg" }),
    ]);
  });

  it("falls back to the Villa 6 placeholder when no tour is exported", () => {
    const tours = demoTours(mkdtempSync(path.join(tmpdir(), "tours-")), new Map(), true);

    expect(tours.map((t) => t.unitCode)).toEqual(["V6"]);
    expect(tours[0]!.scenes[0]!.slug).toBe("exterior");
    const living = tours[0]!.scenes.find((s) => s.slug === "living")!;
    expect(living.variants).toEqual([expect.objectContaining({ slug: "living-porcelanato", label: "Porcelanato", panoramaPath: "demo/panoramas/living-porcelanato.jpg" })]);
  });
});
