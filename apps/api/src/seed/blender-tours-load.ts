import { count, eq } from "drizzle-orm";
import { createDb, developments, floorPlans, scenes, units, type Db } from "@synapse/db";
import { loadConfig, type Config } from "../config";
import { buildManifest } from "../lib/manifest";
import { latestPublication, manifestContent, nextVersion, storePublication } from "../lib/publications";
import { DEMO_DIR } from "./demo-dir";
import { blenderTours, insertTour } from "./tours";

/**
 * Loads the Blender tours exported under the demo dir into a live database without reseeding: only units with no
 * scene yet get one, or the units in `replace`, whose tour is deleted first. The development is published again
 * unless it had unpublished edits of an admin. `pnpm seed:blender-tours [development-slug] [--replace=V6,V7] [--dry-run]`.
 */

export interface LoadResult {
  loaded: string[];
  skipped: string[];
  publishedVersion: number | null;
}

type Development = typeof developments.$inferSelect;

export async function hasUnpublishedEdits(db: Db, config: Config, development: Development): Promise<boolean> {
  const latest = await latestPublication(db, development.id);
  if (!latest) return true;
  const draft = await buildManifest(db, config, development, latest.snapshot.version, new Date());
  return manifestContent(draft, ["updatedAt"]) !== manifestContent(latest.snapshot, ["updatedAt"]);
}

export async function publish(db: Db, config: Config, development: Development): Promise<number> {
  const latest = (await latestPublication(db, development.id))!;
  const manifest = await buildManifest(db, config, development, await nextVersion(db, development.id), new Date());
  const actor = { userId: latest.userId, organizationId: development.organizationId, role: latest.role };
  await storePublication(db, actor, development.id, manifest, { action: "development.publish", restoredFromVersion: null });
  return manifest.version;
}

export async function deleteTour(db: Db, unitId: string) {
  await db.delete(scenes).where(eq(scenes.unitId, unitId));
  await db.delete(floorPlans).where(eq(floorPlans.unitId, unitId));
}

export async function loadBlenderTours(
  db: Db,
  config: Config,
  demoDir: string,
  developmentSlug: string,
  replace: readonly string[] = [],
): Promise<LoadResult> {
  const [development] = await db.select().from(developments).where(eq(developments.slug, developmentSlug));
  if (!development) throw new Error(`No development with slug ${developmentSlug}`);
  const tours = blenderTours(demoDir);
  if (tours.length === 0) throw new Error(`No Blender tour exported under ${demoDir}`);

  const publishable = !(await hasUnpublishedEdits(db, config, development));
  const unitRows = await db
    .select({ id: units.id, code: units.code, scenes: count(scenes.id) })
    .from(units)
    .leftJoin(scenes, eq(scenes.unitId, units.id))
    .where(eq(units.developmentId, development.id))
    .groupBy(units.id);
  const unitByCode = new Map(unitRows.map((u) => [u.code, u]));
  const owner = { organizationId: development.organizationId, developmentId: development.id };
  const result: LoadResult = { loaded: [], skipped: [], publishedVersion: null };
  for (const tour of tours) {
    const unit = unitByCode.get(tour.unitCode);
    if (!unit) continue;
    if (replace.includes(tour.unitCode)) await deleteTour(db, unit.id);
    else if (unit.scenes > 0) {
      result.skipped.push(tour.unitCode);
      continue;
    }
    await insertTour(db, owner, unit.id, tour);
    result.loaded.push(tour.unitCode);
  }
  if (result.loaded.length > 0 && publishable) result.publishedVersion = await publish(db, config, development);
  return result;
}

class DryRun extends Error {}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const developmentSlug = process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? "lomas-del-faro";
  const replace = process.argv.find((arg) => arg.startsWith("--replace="))?.slice("--replace=".length).split(",") ?? [];
  const config = loadConfig();
  const handle = await createDb(config.databaseUrl);
  try {
    await handle.db.transaction(async (tx) => {
      const result = await loadBlenderTours(tx as unknown as Db, config, DEMO_DIR, developmentSlug, replace);
      console.log(`Loaded tours: ${result.loaded.join(", ") || "none"}`);
      console.log(`Units that already had a tour: ${result.skipped.join(", ") || "none"}`);
      if (result.publishedVersion) console.log(`Published v${result.publishedVersion}`);
      else if (result.loaded.length > 0) console.log("Not published: the development has unpublished edits, publish it from the admin.");
      if (dryRun) throw new DryRun();
    });
    console.log("Done.");
  } catch (error) {
    if (!(error instanceof DryRun)) throw error;
    console.log("Dry run: rolled back, nothing was written.");
  } finally {
    await handle.close();
  }
}

if (process.argv[1]?.endsWith("blender-tours-load.ts")) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
