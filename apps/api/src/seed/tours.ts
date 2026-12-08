import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { floorPlans, sceneHotspots, scenes } from "@synapse/db";
import type { Executor } from "../lib/audit";
import { inEnglish } from "./english";

type Point3 = [number, number, number];
const Point2 = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
const Tiles = z.object({ path: z.string(), tileSize: z.number(), faceSizes: z.array(z.number()) });

const HotspotHint = z.object({
  label: z.string(),
  targetSlug: z.string().nullable().optional(),
  type: z.enum(["NAVIGATION", "INFO"]).optional(),
  yaw: z.number(),
  pitch: z.number().optional(),
  description: z.string().optional(),
});
export const PanoramaHint = z
  .object({
    slug: z.string().optional(),
    name: z.string().optional(),
    initialView: z.object({ yaw: z.number(), pitch: z.number(), fov: z.number() }).partial().optional(),
    floorPlanPoint: Point2.nullable().optional(),
    hotspots: z.array(HotspotHint).optional(),
    tiles: Tiles.optional(),
  })
  .passthrough();
export type PanoramaHint = z.infer<typeof PanoramaHint>;

/** `<villa>/app/tour.json`, written by tools/tour-360/exportar_app.mts. Paths are relative to the villa folder. */
const BlenderTourFile = z.object({
  floorPlan: z.object({ name: z.string(), image: z.string(), width: z.number().int().positive(), height: z.number().int().positive() }),
  scenes: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      panorama: z.string(),
      preview: z.string(),
      thumbnail: z.string(),
      tiles: Tiles,
      initialView: z.object({ yaw: z.number(), pitch: z.number(), fov: z.number() }),
      floorPlanPoint: Point2,
      hotspots: z.array(z.object({ label: z.string(), targetSlug: z.string(), yaw: z.number(), pitch: z.number() })),
    }),
  ),
});

interface HotspotSeed {
  label: string;
  targetSlug: string | null;
  type: "NAVIGATION" | "INFO";
  yaw: number;
  pitch: number;
  description: string | null;
}

interface PanoramaMedia {
  panoramaPath: string;
  previewPath: string;
  thumbnailPath: string;
  tiles: z.infer<typeof Tiles> | null;
}

/** Same room and camera as its base scene with other finishes (the tour's material comparison). */
interface VariantSeed extends PanoramaMedia {
  slug: string;
  label: string;
}

interface SceneSeed extends PanoramaMedia {
  slug: string;
  name: string;
  variants?: VariantSeed[];
  initialView: { yaw: number; pitch: number; fov: number };
  floorPlanPoint: { x: number; y: number } | null;
  hotspots: HotspotSeed[];
}

export interface TourSeed {
  unitCode: string;
  floorPlan: { name: string; imagePath: string; modelPath?: string | null; width: number; height: number };
  scenes: SceneSeed[];
}

/**
 * Tours rendered in Blender (tools/tour-360), under the unversioned storage/demo, shared by the villas of the same typology
 * (V6 is the 4D model, V2 the 3D one, V7 the 5D one).
 * Scene slugs are unique per development, hence the unit prefix.
 */
export interface MaterialStyle {
  app: string;
  label: string;
}

const VILLA_6_STYLES: MaterialStyle[] = [
  { app: "app-contemporaneo-dia", label: "Contemporáneo" },
  { app: "app-mediterraneo-dia", label: "Mediterráneo" },
];

const BLENDER_TOURS = [
  ...["V6", "V3", "V4", "V5"].map((unitCode) => ({ unitCode, folder: "tour-villa-6-360", app: "app", styles: VILLA_6_STYLES })),
  ...["V2", "V1"].map((unitCode) => ({ unitCode, folder: "tour-villa-2-360", app: "app", styles: [] })),
  ...["V7", "V8"].map((unitCode) => ({ unitCode, folder: "tour-villa-7-360", app: "app", styles: [] })),
];

const WALK_MODEL = "villa.glb";

function readTour(demoDir: string, folder: string, app: string) {
  const file = path.join(demoDir, folder, app, "tour.json");
  return existsSync(file) ? BlenderTourFile.parse(JSON.parse(readFileSync(file, "utf8"))) : null;
}

export function blenderTour(demoDir: string, unitCode: string, folder: string, app: string, styles: MaterialStyle[] = [], planName = `Villa ${unitCode.slice(1)} · Planta baja`): TourSeed | null {
  const tour = readTour(demoDir, folder, app);
  if (!tour) return null;
  const media = (relative: string) => `demo/${folder}/${relative}`;
  const slug = (sceneSlug: string) => `${unitCode.toLowerCase()}-${sceneSlug}`;
  const panoramaMedia = (s: z.infer<typeof BlenderTourFile>["scenes"][number]): PanoramaMedia => ({
    panoramaPath: media(s.panorama),
    previewPath: media(s.preview),
    thumbnailPath: media(s.thumbnail),
    tiles: { ...s.tiles, path: media(s.tiles.path) },
  });
  const styled = styles.flatMap((style) => {
    const styleTour = readTour(demoDir, folder, style.app);
    return styleTour ? [{ ...style, scenes: new Map(styleTour.scenes.map((s) => [s.slug, s])) }] : [];
  });
  return {
    unitCode,
    floorPlan: {
      ...tour.floorPlan,
      name: planName,
      imagePath: media(tour.floorPlan.image),
      modelPath: existsSync(path.join(demoDir, folder, app, WALK_MODEL)) ? media(`${app}/${WALK_MODEL}`) : null,
    },
    scenes: tour.scenes.map((s) => ({
      slug: slug(s.slug),
      name: s.name,
      ...panoramaMedia(s),
      variants: styled.flatMap((style) => {
        const variant = style.scenes.get(s.slug);
        return variant ? [{ slug: `${slug(s.slug)}-${style.app.replace(/^app-/, "")}`, label: style.label, ...panoramaMedia(variant) }] : [];
      }),
      initialView: s.initialView,
      floorPlanPoint: s.floorPlanPoint,
      hotspots: s.hotspots.map((h) => ({ ...h, targetSlug: slug(h.targetSlug), type: "NAVIGATION" as const, description: null })),
    })),
  };
}

/** Villa 6 placeholder tour from `pnpm assets:generate` (plan meters, see assets generator). */
const PLACEHOLDER: { slug: string; name: string; camera: Point3 }[] = [
  { slug: "exterior", name: "Exterior", camera: [9, 1.7, 19.5] },
  { slug: "living", name: "Living", camera: [4.3, 1.55, 8.3] },
  { slug: "comedor", name: "Comedor", camera: [12.3, 1.55, 6.9] },
  { slug: "cocina", name: "Cocina", camera: [12.9, 1.55, 4.2] },
  { slug: "dormitorio", name: "Dormitorio principal", camera: [3.7, 1.5, 2.6] },
  { slug: "bano", name: "Baño", camera: [7.6, 1.5, 2.7] },
];
const DOORS: { between: [string, string]; at: Point3 }[] = [
  { between: ["exterior", "living"], at: [9.0, 1.17, 12] },
  { between: ["living", "comedor"], at: [10, 1.22, 8] },
  { between: ["comedor", "cocina"], at: [14.5, 0.99, 5] },
  { between: ["living", "dormitorio"], at: [3, 0.99, 5] },
  { between: ["dormitorio", "bano"], at: [6, 0.99, 1.7] },
];

/** Plan meters -> normalized floor plan point (SVG 1000x700, 40 px/m, origin 40,50). Null when outside the plan. */
function planPoint(camera: Point3): { x: number; y: number } | null {
  const x = (40 + 40 * camera[0]) / 1000;
  const y = (50 + 40 * camera[2]) / 700;
  return x <= 1 && y <= 1 ? { x: Math.round(x * 1e4) / 1e4, y: Math.round(y * 1e4) / 1e4 } : null;
}

function yawPitch(from: Point3, to: Point3): { yaw: number; pitch: number } {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  return { yaw: Math.atan2(dx, -dz), pitch: Math.atan2(to[1] - from[1], Math.hypot(dx, dz)) };
}

function doorHotspots(slug: string): HotspotSeed[] {
  const from = PLACEHOLDER.find((t) => t.slug === slug)!;
  return DOORS.flatMap((door) => {
    const [a, b] = door.between;
    const target = a === slug ? b : b === slug ? a : null;
    if (!target) return [];
    const targetName = PLACEHOLDER.find((t) => t.slug === target)!.name;
    return [{ label: targetName, targetSlug: target, type: "NAVIGATION" as const, ...yawPitch(from.camera, door.at), description: null }];
  });
}

const placeholderMedia = (name: string, tiles: PanoramaHint["tiles"]): PanoramaMedia => ({
  panoramaPath: `demo/panoramas/${name}.jpg`,
  previewPath: `demo/panoramas/${name}-preview.jpg`,
  thumbnailPath: `demo/thumbs/${name}.jpg`,
  tiles: tiles ? { ...tiles, path: `demo/panoramas/${name}-tiles` } : null,
});

const PLACEHOLDER_VARIANTS: Record<string, { name: string; label: string }[]> = { living: [{ name: "living-porcelanato", label: "Porcelanato" }] };

function placeholderVilla6Tour(panoramas: ReadonlyMap<string, PanoramaHint>): TourSeed {
  return {
    unitCode: "V6",
    floorPlan: { name: "Villa 6 · Planta baja", imagePath: "demo/floorplans/villa-6.svg", width: 1000, height: 700 },
    scenes: PLACEHOLDER.map((t) => {
      const hint = panoramas.get(t.slug);
      return {
        slug: t.slug,
        name: hint?.name ?? t.name,
        ...placeholderMedia(t.slug, hint?.tiles),
        variants: (PLACEHOLDER_VARIANTS[t.slug] ?? []).map((v) => ({ slug: v.name, label: v.label, ...placeholderMedia(v.name, hint?.tiles) })),
        initialView: { yaw: hint?.initialView?.yaw ?? 0, pitch: hint?.initialView?.pitch ?? 0, fov: hint?.initialView?.fov ?? 1.2 },
        floorPlanPoint: hint?.floorPlanPoint !== undefined ? hint.floorPlanPoint : planPoint(t.camera),
        hotspots: hint?.hotspots
          ? hint.hotspots.map((h) => ({ label: h.label, targetSlug: h.targetSlug ?? null, type: h.type ?? (h.targetSlug ? "NAVIGATION" : "INFO"), yaw: h.yaw, pitch: h.pitch ?? 0, description: h.description ?? null }))
          : doorHotspots(t.slug),
      };
    }),
  };
}

/** The Blender tours exported under `demoDir`, one per villa of each rendered typology. */
export function blenderTours(demoDir: string): TourSeed[] {
  return BLENDER_TOURS.flatMap(({ unitCode, folder, app, styles }) => blenderTour(demoDir, unitCode, folder, app, styles) ?? []);
}

/** Blender tours when exported; the generated placeholder keeps Villa 6 touring on a clean checkout (CI, e2e). */
export function demoTours(demoDir: string, panoramas: ReadonlyMap<string, PanoramaHint>, withBlender: boolean): TourSeed[] {
  const blender = withBlender ? blenderTours(demoDir) : [];
  return blender.some((t) => t.unitCode === "V6") ? blender : [placeholderVilla6Tour(panoramas), ...blender];
}

const mediaColumns = (m: PanoramaMedia) => ({ panoramaPath: m.panoramaPath, previewPath: m.previewPath, thumbnailPath: m.thumbnailPath, tiles: m.tiles });

/** Scenes first, then their material variants and hotspots (they reference scene ids), then the floor plan. */
export async function insertTour(tx: Executor, owner: { organizationId: string; developmentId: string }, unitId: string, tour: TourSeed) {
  const sceneRows = await tx
    .insert(scenes)
    .values(
      tour.scenes.map((s, index) => ({
        ...owner,
        unitId,
        slug: s.slug,
        name: s.name,
        translations: inEnglish({ name: s.name }),
        sortOrder: index,
        ...mediaColumns(s),
        initialYaw: s.initialView.yaw,
        initialPitch: s.initialView.pitch,
        initialFov: s.initialView.fov,
        floorPlanX: s.floorPlanPoint?.x ?? null,
        floorPlanY: s.floorPlanPoint?.y ?? null,
      })),
    )
    .returning();
  const sceneId = new Map(sceneRows.map((s) => [s.slug, s.id]));
  const variantRows = tour.scenes.flatMap((s) =>
    (s.variants ?? []).map((v, index) => ({
      ...owner,
      unitId,
      slug: v.slug,
      name: s.name,
      translations: inEnglish({ name: s.name, variantLabel: v.label }),
      sortOrder: index,
      ...mediaColumns(v),
      initialYaw: s.initialView.yaw,
      initialPitch: s.initialView.pitch,
      initialFov: s.initialView.fov,
      variantOf: sceneId.get(s.slug)!,
      variantLabel: v.label,
    })),
  );
  if (variantRows.length > 0) await tx.insert(scenes).values(variantRows);
  const hotspotRows = tour.scenes.flatMap((s) =>
    s.hotspots.flatMap((h) => {
      const target = h.targetSlug ? sceneId.get(h.targetSlug) : null;
      if (h.targetSlug && !target) return [];
      return [{ organizationId: owner.organizationId, sceneId: sceneId.get(s.slug)!, type: h.type, label: h.label, yaw: h.yaw, pitch: h.pitch, targetSceneId: target ?? null, description: h.description, translations: inEnglish({ label: h.label, description: h.description }) }];
    }),
  );
  if (hotspotRows.length > 0) await tx.insert(sceneHotspots).values(hotspotRows);
  await tx.insert(floorPlans).values({ ...owner, unitId, name: tour.floorPlan.name, translations: inEnglish({ name: tour.floorPlan.name }), imagePath: tour.floorPlan.imagePath, modelPath: tour.floorPlan.modelPath ?? null, width: tour.floorPlan.width, height: tour.floorPlan.height });
}
