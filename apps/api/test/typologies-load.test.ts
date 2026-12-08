import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { developments, organizations } from "@synapse/db";
import { loadConfig } from "../src/config";
import { latestPublication } from "../src/lib/publications";
import { DEMO_BRAND, LOMAS_PROJECT_FIELDS, TYPOLOGY_SLUGS } from "../src/seed/projects";
import { loadTypologies } from "../src/seed/typologies-load";
import { ADMIN, createTestContext, EMAILS, type TestContext } from "./helpers";

let ctx: TestContext;
const load = () => loadTypologies(ctx.db, loadConfig(), mkdtempSync(path.join(tmpdir(), "typologies-")), "dev-a");

beforeAll(async () => {
  ctx = await createTestContext();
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
});
