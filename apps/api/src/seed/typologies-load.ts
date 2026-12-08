import { and, eq, inArray, isNull } from "drizzle-orm";
import { createDb, developments, organizations, type Db } from "@synapse/db";
import { loadConfig, type Config } from "../config";
import { buildManifest } from "../lib/manifest";
import { latestPublication, storePublication } from "../lib/publications";
import { hasUnpublishedEdits, publish } from "./blender-tours-load";
import { DEMO_DIR } from "./demo-dir";
import { DEMO_BRAND, insertTypologyProjects, LOMAS_PROJECT_FIELDS, TYPOLOGY_SLUGS } from "./projects";

/**
 * Brings a live database seeded before the typology projects up to date without reseeding: renames the demo brand if
 * it still has the old name, fills the project fields of Lomas del Faro and inserts the five typology projects, each
 * published as v1. `pnpm seed:typologies [--dry-run]`.
 */

const OLD_DEMO_NAME = "Synapse Demo Realty";
const LOMAS_SLUG = "lomas-del-faro";

export interface TypologiesResult {
  renamedBrand: boolean;
  lomasPublishedVersion: number | null;
  lomasUpdated: boolean;
  insertedProjects: string[];
}

export async function loadTypologies(db: Db, config: Config, demoDir: string, lomasSlug = LOMAS_SLUG): Promise<TypologiesResult> {
  const [lomas] = await db.select().from(developments).where(eq(developments.slug, lomasSlug));
  if (!lomas) throw new Error(`No development with slug ${lomasSlug}`);
  const lomasPublication = await latestPublication(db, lomas.id);
  if (!lomasPublication) throw new Error(`${lomasSlug} has never been published`);
  const actor = { userId: lomasPublication.userId, organizationId: lomas.organizationId, role: lomasPublication.role };
  const result: TypologiesResult = { renamedBrand: false, lomasUpdated: false, lomasPublishedVersion: null, insertedProjects: [] };

  const renamed = await db
    .update(organizations)
    .set(DEMO_BRAND)
    .where(and(eq(organizations.id, lomas.organizationId), eq(organizations.name, OLD_DEMO_NAME)))
    .returning({ id: organizations.id });
  result.renamedBrand = renamed.length > 0;

  if (lomas.category === null) {
    const publishable = !(await hasUnpublishedEdits(db, config, lomas));
    const [updated] = await db.update(developments).set(LOMAS_PROJECT_FIELDS).where(and(eq(developments.id, lomas.id), isNull(developments.category))).returning();
    result.lomasUpdated = true;
    if (publishable) result.lomasPublishedVersion = await publish(db, config, updated!);
  }

  const existing = await db.select({ slug: developments.slug }).from(developments).where(inArray(developments.slug, TYPOLOGY_SLUGS));
  if (existing.length === 0) {
    const projects = await insertTypologyProjects(db, lomas.organizationId, actor.userId, demoDir);
    for (const project of projects) {
      const manifest = await buildManifest(db, config, project, 1, new Date());
      await storePublication(db, actor, project.id, manifest, { action: "development.publish", restoredFromVersion: null });
      result.insertedProjects.push(project.slug);
    }
  }
  return result;
}

class DryRun extends Error {}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const config = loadConfig();
  const handle = await createDb(config.databaseUrl);
  try {
    await handle.db.transaction(async (tx) => {
      const result = await loadTypologies(tx as unknown as Db, config, DEMO_DIR);
      console.log(`Brand renamed: ${result.renamedBrand ? "yes" : "no (already renamed)"}`);
      console.log(`Lomas del Faro fields: ${result.lomasUpdated ? "filled" : "already set"}`);
      if (result.lomasPublishedVersion) console.log(`Lomas del Faro published v${result.lomasPublishedVersion}`);
      else if (result.lomasUpdated) console.log("Lomas del Faro not published: it has unpublished edits, publish it from the admin.");
      console.log(`Projects inserted and published: ${result.insertedProjects.join(", ") || "none (already loaded)"}`);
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

if (process.argv[1]?.endsWith("typologies-load.ts")) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
