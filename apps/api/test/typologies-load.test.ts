import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { and, eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { developments, organizations, scenes } from "@synapse/db";
import { loadConfig } from "../src/config";
import { latestPublication } from "../src/lib/publications";
import { DEMO_BRAND, LOMAS_PROJECT_FIELDS, TYPOLOGY_SLUGS } from "../src/seed/projects";
import { loadTypologies, refreshTypologyTours } from "../src/seed/typologies-load";
import { ADMIN, createTestContext, EMAILS, type TestContext } from "./helpers";
import { exportedTour } from "./tour-export";

let ctx: TestContext;
let demoDir: string;
const load = () => loadTypologies(ctx.db, loadConfig(), demoDir, "dev-a");
const tourFile = (slug: string) => path.join(demoDir, `tour-${slug}-360`, "app", "tour.json");

beforeAll(async () => {
  ctx = await createTestContext();
  demoDir = mkdtempSync(path.join(tmpdir(), "typologies-"));
  for (const slug of TYPOLOGY_SLUGS) exportedTour(demoDir, `tour-${slug}-360`, slug);
  await ctx.db.update(organizations).set({ name: "Synapse Demo Realty" }).where(eq(organizations.id, ctx.fx.orgA));
  const owner = await ctx.login(EMAILS.owner);
  await ctx.app.inject({ method: "POST", url: `${ADMIN}/developments/${ctx.fx.devA}/publish`, headers: { cookie: owner } });
});
afterAll(() => ctx.close());

describe("loadTypologies", () => {
  it("renames the brand, fills the project fields and publishes the five projects", async () => {
    const result = await load();

    expect(result).toEqual({ renamedBrand: true, lomasUpdated: true, lomasPublishedVersion: 2, insertedProjects: TYPOLOGY_SLUGS });
    const [org] = await ctx.db.select().from(organizations).where(eq(organizations.id, ctx.fx.orgA));
    expect(org).toMatchObject(DEMO_BRAND);
    const [dev] = await ctx.db.select().from(developments).where(eq(developments.id, ctx.fx.devA));
    expect(dev).toMatchObject(LOMAS_PROJECT_FIELDS);
    const projects = await ctx.db.select().from(developments).where(inArray(developments.slug, TYPOLOGY_SLUGS));
    for (const project of projects) {
      expect(project.organizationId).toBe(ctx.fx.orgA);
      expect((await latestPublication(ctx.db, project.id))?.snapshot.version).toBe(1);
    }
  });

  it("is idempotent", async () => {
    expect(await load()).toEqual({ renamedBrand: false, lomasUpdated: false, lomasPublishedVersion: null, insertedProjects: [] });
  });

  it("refreshes the typology tours from their exported files and publishes them again", async () => {
    for (const slug of TYPOLOGY_SLUGS) {
      const tour = JSON.parse(readFileSync(tourFile(slug), "utf8"));
      tour.scenes[0].initialView.yaw = 2;
      writeFileSync(tourFile(slug), JSON.stringify(tour));
    }

    expect(await refreshTypologyTours(ctx.db, loadConfig(), demoDir)).toEqual(expect.arrayContaining(TYPOLOGY_SLUGS.map((slug) => `${slug} v2`)));
    const living = await ctx.db
      .select({ yaw: scenes.initialYaw })
      .from(scenes)
      .innerJoin(developments, eq(developments.id, scenes.developmentId))
      .where(and(inArray(developments.slug, TYPOLOGY_SLUGS), like(scenes.slug, "%-living")));
    expect(living.map((s) => s.yaw)).toEqual(TYPOLOGY_SLUGS.map(() => 2));
  });
});
