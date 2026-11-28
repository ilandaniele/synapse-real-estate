import { and, asc, desc, eq } from "drizzle-orm";
import { DevelopmentManifest } from "@synapse/contracts";
import { amenities as amenitiesTable, buildings, constructionUpdates, floorPlans, galleryItems, paymentPlans, pointsOfInterest, scenes as scenesTable, units, type Db, type schema } from "@synapse/db";
import { isPubliclyVisible } from "@synapse/domain";
import type { Config } from "../config";
import {
  amenityToContract,
  paymentPlanToContract,
  buildingToContract,
  constructionUpdateToContract,
  developmentToContract,
  floorPlanToContract,
  galleryToContract,
  iso,
  loadScenes,
  loadUnits,
  poiToContract,
} from "./mappers";

type DevelopmentRow = (typeof schema.developments)["$inferSelect"];

type UnitScopedContent = Pick<DevelopmentManifest, "units" | "scenes" | "floorPlans" | "gallery">;

/** «Consultar precio»: a unit whose price is hidden is published without it. */
export function withPublicPrice<T extends { price: string | null; priceVisible: boolean }>(unit: T): T {
  return unit.priceVisible ? unit : { ...unit, price: null };
}

/**
 * Keeps only the given units and drops everything that references any other unit: scenes, floor plans,
 * gallery items, and hotspots pointing into a dropped scene.
 */
export function restrictToUnits<T extends UnitScopedContent>(content: T, unitIds: ReadonlySet<string>): T {
  const allowed = (unitId: string | null) => unitId === null || unitIds.has(unitId);
  const keptScenes = content.scenes.filter((s) => allowed(s.unitId));
  const sceneIds = new Set(keptScenes.map((s) => s.id));
  return {
    ...content,
    units: content.units.filter((u) => unitIds.has(u.id)),
    scenes: keptScenes.map((s) => ({
      ...s,
      hotspots: s.hotspots.filter((h) => h.targetSceneId === null || sceneIds.has(h.targetSceneId)),
    })),
    floorPlans: content.floorPlans.filter((p) => allowed(p.unitId)),
    gallery: content.gallery.filter((g) => allowed(g.unitId)),
  };
}

/**
 * Builds the public snapshot from current rows. Only publicly visible units are included, and nothing that
 * references an excluded unit (scenes, floor plans, gallery items, hotspots into those scenes) leaks out.
 * Throws a ZodError if the result does not satisfy the contract.
 */
export async function buildManifest(
  db: Db,
  config: Config,
  development: DevelopmentRow,
  version: number,
  publishedAt: Date,
): Promise<DevelopmentManifest> {
  const orgId = development.organizationId;
  const [allUnits, allScenes, plans, gallery, pois, progress, amenityRows, planRows, buildingRows] = await Promise.all([
    loadUnits(db, orgId, eq(units.developmentId, development.id)),
    loadScenes(db, config, orgId, eq(scenesTable.developmentId, development.id)),
    db
      .select()
      .from(floorPlans)
      .where(and(eq(floorPlans.organizationId, orgId), eq(floorPlans.developmentId, development.id)))
      .orderBy(asc(floorPlans.createdAt)),
    db
      .select()
      .from(galleryItems)
      .where(and(eq(galleryItems.organizationId, orgId), eq(galleryItems.developmentId, development.id)))
      .orderBy(asc(galleryItems.sortOrder)),
    db
      .select()
      .from(pointsOfInterest)
      .where(and(eq(pointsOfInterest.organizationId, orgId), eq(pointsOfInterest.developmentId, development.id)))
      .orderBy(asc(pointsOfInterest.name)),
    db
      .select()
      .from(constructionUpdates)
      .where(and(eq(constructionUpdates.organizationId, orgId), eq(constructionUpdates.developmentId, development.id)))
      .orderBy(desc(constructionUpdates.day), desc(constructionUpdates.createdAt)),
    db
      .select()
      .from(amenitiesTable)
      .where(and(eq(amenitiesTable.organizationId, orgId), eq(amenitiesTable.developmentId, development.id)))
      .orderBy(asc(amenitiesTable.sortOrder), asc(amenitiesTable.name)),
    db
      .select()
      .from(paymentPlans)
      .where(and(eq(paymentPlans.organizationId, orgId), eq(paymentPlans.developmentId, development.id)))
      .orderBy(asc(paymentPlans.sortOrder), asc(paymentPlans.name)),
    db
      .select()
      .from(buildings)
      .where(and(eq(buildings.organizationId, orgId), eq(buildings.developmentId, development.id)))
      .orderBy(asc(buildings.code)),
  ]);

  const visibleIds = new Set(allUnits.filter((u) => isPubliclyVisible(u.status)).map((u) => u.id));
  const content = restrictToUnits(
    {
      units: allUnits.map(withPublicPrice),
      scenes: allScenes,
      floorPlans: plans.map((p) => floorPlanToContract(config, p)),
      gallery: gallery.map((g) => galleryToContract(config, g)),
    },
    visibleIds,
  );

  return DevelopmentManifest.parse({
    version,
    publishedAt: iso(publishedAt),
    development: developmentToContract(config, development),
    ...content,
    pointsOfInterest: pois.map(poiToContract),
    constructionUpdates: progress.map((c) => constructionUpdateToContract(config, c)),
    amenities: amenityRows.map((a) => amenityToContract(config, a)),
    paymentPlans: planRows.map(paymentPlanToContract),
    buildings: buildingRows.map(buildingToContract),
  });
}
