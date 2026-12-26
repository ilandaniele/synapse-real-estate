import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const demo = path.resolve(import.meta.dirname, "../storage/demo");
const tour = path.join(demo, "tour-duplex-360");

if (existsSync(tour)) {
  console.log("storage/demo/tour-duplex-360 already exists; left untouched");
  process.exit(0);
}

const { panoramas } = JSON.parse(readFileSync(path.join(demo, "manifest.json"), "utf8"));
const living = panoramas.find((panorama) => panorama.slug === "living");

const copies = {
  "panoramas/living.jpg": "living.jpg",
  "panoramas/living-preview.jpg": "living-preview.jpg",
  "panoramas/living-tiles": "living-tiles",
  "thumbs/living.jpg": "living-thumb.jpg",
  "floorplans/villa-6.svg": "plano.svg",
};
mkdirSync(path.join(tour, "app"), { recursive: true });
for (const [from, to] of Object.entries(copies)) cpSync(path.join(demo, from), path.join(tour, to), { recursive: true });

const scene = {
  slug: "living",
  name: "Living",
  panorama: "living.jpg",
  preview: "living-preview.jpg",
  thumbnail: "living-thumb.jpg",
  tiles: { ...living.tiles, path: "living-tiles" },
  initialView: { yaw: 0, pitch: 0, fov: 1.2 },
  floorPlanPoint: { x: 0.5, y: 0.5 },
  hotspots: [],
};
const floorPlan = { name: "Dúplex", image: "plano.svg", width: 1000, height: 700 };
writeFileSync(path.join(tour, "app", "tour.json"), JSON.stringify({ floorPlan, scenes: [scene] }));
