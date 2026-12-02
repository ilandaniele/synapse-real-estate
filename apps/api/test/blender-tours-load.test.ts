import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { floorPlans, scenes, units } from "@synapse/db";
import { loadConfig } from "../src/config";
import { DevelopmentManifest } from "@synapse/contracts";
import { latestPublication, manifestContent } from "../src/lib/publications";
import { loadBlenderTours } from "../src/seed/blender-tours-load";
import { ADMIN, createTestContext, EMAILS, type TestContext } from "./helpers";
import { exportedTour } from "./tour-export";

let ctx: TestContext;
let demoDir: string;
const load = () => loadBlenderTours(ctx.db, loadConfig(), demoDir, "dev-a");

beforeAll(async () => {
  ctx = await createTestContext();
  demoDir = mkdtempSync(path.join(tmpdir(), "tours-"));
  exportedTour(demoDir, "tour-villa-6-360", "Villa 6");
  exportedTour(demoDir, "tour-villa-2-360", "Villa 2");
  const owner = await ctx.login(EMAILS.owner);
  await ctx.app.inject({ method: "POST", url: `${ADMIN}/developments/${ctx.fx.devA}/publish`, headers: { cookie: owner } });
});
afterAll(() => ctx.close());

describe("loadBlenderTours", () => {
  it("tours only the units without a tour and publishes them", async () => {
    const result = await load();

    expect(result).toEqual({ loaded: ["V3", "V2"], skipped: ["V1"], publishedVersion: 2 });
    const manifest = (await latestPublication(ctx.db, ctx.fx.devA))!.snapshot;
    expect(manifest.version).toBe(2);
    expect(JSON.stringify(manifest)).toContain("v3-living");
  });

  it("is idempotent", async () => {
    expect(await load()).toEqual({ loaded: [], skipped: ["V3", "V2", "V1"], publishedVersion: null });
  });

  it("replaces the tour of the given units and publishes it", async () => {
    const sceneCount = () => ctx.db.$count(scenes, eq(scenes.unitId, ctx.fx.unitA3));
    const before = await sceneCount();

    expect(await loadBlenderTours(ctx.db, loadConfig(), demoDir, "dev-a", ["V3"])).toEqual({ loaded: ["V3"], skipped: ["V2", "V1"], publishedVersion: 3 });
    expect(await sceneCount()).toBe(before);
    expect(await ctx.db.$count(floorPlans, eq(floorPlans.unitId, ctx.fx.unitA3))).toBe(1);
  });

  it("loads but does not publish over unpublished admin edits", async () => {
    await ctx.db.update(units).set({ price: "1" }).where(eq(units.id, ctx.fx.unitA3));
    await ctx.db.delete(scenes).where(eq(scenes.unitId, ctx.fx.unitA2));
    await ctx.db.delete(floorPlans).where(eq(floorPlans.unitId, ctx.fx.unitA2));

    expect(await load()).toEqual({ loaded: ["V2"], skipped: ["V3", "V1"], publishedVersion: null });
  });
});

describe("manifestContent", () => {
  it("ignores item order and fields an older snapshot lacks", async () => {
    const manifest = (await latestPublication(ctx.db, ctx.fx.devA))!.snapshot;
    const { amenities: _amenities, ...older } = structuredClone(manifest);
    older.scenes.reverse();
    older.units = older.units.map(({ priceVisible: _priceVisible, ...unit }) => unit) as typeof older.units;

    expect(manifestContent(DevelopmentManifest.parse(older), [])).toBe(manifestContent(manifest, []));
  });
});
