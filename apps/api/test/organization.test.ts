import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type SharpFn from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Organization, OrganizationPortfolio, UnitDevelopments } from "@synapse/contracts";
import { ADMIN, createTestContext, EMAILS, uploadFile, type TestContext } from "./helpers";

const sharp = createRequire(path.resolve(import.meta.dirname, "../../../workers/asset-processing/package.json"))("sharp") as typeof SharpFn;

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
    for (const invalid of [{ brandColor: "red" }, { brandColor: "#12345" }, { name: " " }, { tagline: "x".repeat(161) }, { accentColor: "gold" }, { headingFont: "comic-sans" }, { bodyFont: "" }, { whatsappNumber: "11 5555-0000" }, { about: "x".repeat(1201) }]) {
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

  it("saves the site theme, the company text and the WhatsApp number", async () => {
    const theme = { about: "Más de 20 años construyendo.", accentColor: "#c2410c", headingFont: "playfair", bodyFont: "verdana", whatsappNumber: "+5491155550000" };
    const res = await patch(owner, theme);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject(theme);
    expect(Organization.parse((await ctx.app.inject({ method: "GET", url: ORG_URL, headers: { cookie: owner } })).json())).toMatchObject(theme);
    expect((await patch(owner, { whatsappNumber: null })).json().whatsappNumber).toBeNull();
  });

  it("a partial change keeps the fields it does not send", async () => {
    const theme = { about: "Obras con entrega en plazo.", accentColor: "#0f766e", headingFont: "playfair", bodyFont: "verdana", whatsappNumber: "+5491155550001" };
    expect((await patch(owner, theme)).statusCode).toBe(200);
    const res = await patch(owner, { logoAssetId: null });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject(theme);
  });
});

describe("organization logo", () => {
  it("publishes an uploaded logo, shows it on the portfolio and removes it with null", async () => {
    const png = await sharp({ create: { width: 64, height: 32, channels: 3, background: "#1d4ed8" } }).png().toBuffer();
    const { assetId } = await uploadFile(ctx, owner, "logo.png", png);
    const res = await patch(owner, { logoAssetId: assetId });
    expect(res.statusCode).toBe(200);
    const published = `published/${ctx.fx.orgA}/${assetId}.png`;
    expect(Organization.parse(res.json()).logoUrl).toMatch(new RegExp(`/media/${published}$`));
    expect(existsSync(path.join(ctx.storageDir, published))).toBe(true);

    expect((await patch(owner, { tagline: "Casas frente al mar" })).json().logoUrl).toMatch(/\.png$/);
    expect(OrganizationPortfolio.parse((await portfolio("org-a")).json()).organization.logoUrl).toMatch(/\.png$/);

    const cleared = await patch(owner, { logoAssetId: null });
    expect(cleared.statusCode).toBe(200);
    expect(cleared.json().logoUrl).toBeNull();
  });

  it("rejects non-image assets, unknown ids and another organization's asset (400)", async () => {
    const pdf = await uploadFile(ctx, owner, "memoria.pdf", Buffer.from("%PDF-1.4 test"));
    if (pdf.assetId) expect((await patch(owner, { logoAssetId: pdf.assetId })).statusCode).toBe(400);
    expect((await patch(owner, { logoAssetId: "00000000-0000-4000-8000-000000000000" })).statusCode).toBe(400);
    expect((await patch(owner, { logoAssetId: "no-es-uuid" })).statusCode).toBe(400);
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#000" } }).png().toBuffer();
    const foreign = await uploadFile(ctx, ownerB, "logo-b.png", png);
    expect((await patch(owner, { logoAssetId: foreign.assetId })).statusCode).toBe(400);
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

describe("unit lookup (public)", () => {
  const lookup = async (org: string, unit: string) => {
    const res = await ctx.app.inject({ method: "GET", url: `/api/v1/public/organizations/${org}/units/${unit}` });
    expect(res.statusCode).toBe(200);
    return UnitDevelopments.parse(res.json()).developments;
  };

  it("names the published development that lists the unit", async () => {
    await ctx.app.inject({ method: "POST", url: `${ADMIN}/developments/${ctx.fx.devA}/publish`, headers: { cookie: owner } });
    expect(await lookup("org-a", "villa-v1")).toEqual(["dev-a"]);
  });

  it("finds nothing for unlisted units, unknown slugs and other organizations", async () => {
    expect(await lookup("org-a", "villa-v2")).toEqual([]);
    expect(await lookup("org-a", "no-existe")).toEqual([]);
    expect(await lookup("org-a", "villa-b1")).toEqual([]);
    expect(await lookup("no-existe", "villa-v1")).toEqual([]);
  });
});
