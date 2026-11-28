import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Organization, OrganizationPortfolio } from "@synapse/contracts";
import { ADMIN, createTestContext, EMAILS, type TestContext } from "./helpers";

let ctx: TestContext;
let owner: string;
let editor: string;
let viewer: string;
let ownerB: string;
beforeAll(async () => {
  ctx = await createTestContext();
  [owner, editor, viewer, ownerB] = await Promise.all([ctx.login(EMAILS.owner), ctx.login(EMAILS.editor), ctx.login(EMAILS.viewer), ctx.login(EMAILS.ownerB)]);
});
afterAll(() => ctx.close());

const ORG_URL = `${ADMIN}/organization`;
const portfolio = (slug: string) => ctx.app.inject({ method: "GET", url: `/api/v1/public/organizations/${slug}` });
const patch = (cookie: string, payload: object) => ctx.app.inject({ method: "PATCH", url: ORG_URL, headers: { cookie }, payload });

describe("organization branding (admin)", () => {
  it("lets any member read the branding of their own organization", async () => {
    const res = await ctx.app.inject({ method: "GET", url: ORG_URL, headers: { cookie: viewer } });
    expect(res.statusCode).toBe(200);
    expect(Organization.parse(res.json())).toMatchObject({ slug: "org-a", name: "Org A", tagline: "", brandColor: "#0b1220" });
    expect((await ctx.app.inject({ method: "GET", url: ORG_URL })).statusCode).toBe(401);
  });

  it("only the owner may change it (403 for editor and viewer)", async () => {
    expect((await patch(editor, { tagline: "x" })).statusCode).toBe(403);
    expect((await patch(viewer, { tagline: "x" })).statusCode).toBe(403);
  });

  it("validates the color and the lengths (400)", async () => {
    for (const invalid of [{ brandColor: "red" }, { brandColor: "#12345" }, { name: " " }, { tagline: "x".repeat(161) }]) {
      expect((await patch(owner, invalid)).statusCode, JSON.stringify(invalid)).toBe(400);
    }
  });

  it("updates only the caller's organization", async () => {
    const res = await patch(owner, { tagline: "Casas frente al mar", brandColor: "#1d4ed8" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ slug: "org-a", tagline: "Casas frente al mar", brandColor: "#1d4ed8" });
    const other = await ctx.app.inject({ method: "GET", url: ORG_URL, headers: { cookie: ownerB } });
    expect(other.json()).toMatchObject({ slug: "org-b", tagline: "", brandColor: "#0b1220" });
  });
});

describe("organization portfolio (public)", () => {
  it("returns 404 for an unknown organization", async () => {
    expect((await portfolio("no-existe")).statusCode).toBe(404);
  });

  it("lists only published developments of that organization, with availability", async () => {
    const before = OrganizationPortfolio.parse((await portfolio("org-a")).json());
    expect(before.developments).toEqual([]);

    expect((await ctx.app.inject({ method: "POST", url: `${ADMIN}/developments/${ctx.fx.devA}/publish`, headers: { cookie: owner } })).statusCode).toBe(201);
    const res = await portfolio("org-a");
    expect(res.statusCode).toBe(200);
    const body = OrganizationPortfolio.parse(res.json());
    expect(body.organization).toMatchObject({ slug: "org-a", tagline: "Casas frente al mar", brandColor: "#1d4ed8" });
    expect(body.developments.map((d) => d.development.slug)).toEqual(["dev-a"]);
    expect(body.developments[0]).toMatchObject({ availableUnits: 1, totalUnits: 2 });
    expect(JSON.stringify(body)).not.toContain("dev-b");
  });
});
