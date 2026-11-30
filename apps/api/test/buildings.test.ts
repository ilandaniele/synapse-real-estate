import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Building, DevelopmentManifest, Unit } from "@synapse/contracts";
import { ADMIN, createTestContext, EMAILS, type TestContext } from "./helpers";

let ctx: TestContext;
let editor: string;
let viewer: string;
let ownerB: string;
let owner: string;
beforeAll(async () => {
  ctx = await createTestContext();
  [editor, viewer, ownerB, owner] = await Promise.all([ctx.login(EMAILS.editor), ctx.login(EMAILS.viewer), ctx.login(EMAILS.ownerB), ctx.login(EMAILS.owner)]);
});
afterAll(() => ctx.close());

const send = (method: "POST" | "PATCH" | "DELETE" | "GET", url: string, cookie: string, payload?: object) =>
  ctx.app.inject({ method, url, headers: { cookie }, ...(payload ? { payload } : {}) });
const list = (devId = ctx.fx.devA) => `${ADMIN}/developments/${devId}/buildings`;
const unitUrl = (id: string) => `${ADMIN}/units/${id}`;
let counter = 0;
const createBuilding = async (cookie = editor, devId = ctx.fx.devA, floors = 4) => {
  const res = await send("POST", list(devId), cookie, { code: `T${++counter}`, name: `Torre ${counter}`, floors });
  expect(res.statusCode).toBe(201);
  return Building.parse(res.json());
};

describe("buildings CRUD", () => {
  it("creates, updates and deletes a building", async () => {
    const building = await createBuilding();
    expect(building).toMatchObject({ developmentId: ctx.fx.devA, floors: 4 });
    const patched = await send("PATCH", `${ADMIN}/buildings/${building.id}`, editor, { name: "Torre Norte", floors: 6 });
    expect(patched.json()).toMatchObject({ name: "Torre Norte", floors: 6 });
    expect((await send("DELETE", `${ADMIN}/buildings/${building.id}`, editor)).statusCode).toBe(204);
    expect((await send("DELETE", `${ADMIN}/buildings/${building.id}`, editor)).statusCode).toBe(404);
  });

  it("stores, keeps on unrelated patches and clears the tower position in the masterplan", async () => {
    const building = await createBuilding();
    expect(building.markerPosition).toBeNull();
    const placed = await send("PATCH", `${ADMIN}/buildings/${building.id}`, editor, { markerPosition: [12.5, 0, -30] });
    expect(Building.parse(placed.json()).markerPosition).toEqual([12.5, 0, -30]);
    const renamed = await send("PATCH", `${ADMIN}/buildings/${building.id}`, editor, { name: "Torre Sur" });
    expect(Building.parse(renamed.json()).markerPosition).toEqual([12.5, 0, -30]);
    const cleared = await send("PATCH", `${ADMIN}/buildings/${building.id}`, editor, { markerPosition: null });
    expect(Building.parse(cleared.json()).markerPosition).toBeNull();
    for (const invalid of [[1, 2], [1, 2, "3"], [0, 0, 10001]]) {
      expect((await send("PATCH", `${ADMIN}/buildings/${building.id}`, editor, { markerPosition: invalid })).statusCode, JSON.stringify(invalid)).toBe(400);
    }
  });

  it("validates fields and rejects a duplicate code (409)", async () => {
    for (const invalid of [{ code: " " }, { name: "" }, { floors: 0 }, { floors: 201 }, { floors: 2.5 }]) {
      expect((await send("POST", list(), editor, { code: "X", name: "X", floors: 3, ...invalid })).statusCode, JSON.stringify(invalid)).toBe(400);
    }
    const building = await createBuilding();
    expect((await send("POST", list(), editor, { code: building.code, name: "Otra", floors: 2 })).statusCode).toBe(409);
  });
});

describe("unit placement", () => {
  it("assigns a unit to a floor and publishes buildings and floors in the manifest", async () => {
    const building = await createBuilding();
    const res = await send("PATCH", unitUrl(ctx.fx.unitA1), editor, { buildingId: building.id, floorLevel: 2 });
    expect(res.statusCode).toBe(200);
    expect(Unit.parse(res.json())).toMatchObject({ buildingId: building.id, floorLevel: 2 });

    expect((await send("POST", `${ADMIN}/developments/${ctx.fx.devA}/publish`, owner)).statusCode).toBe(201);
    const manifest = DevelopmentManifest.parse((await ctx.app.inject({ method: "GET", url: "/api/v1/public/developments/dev-a/manifest" })).json());
    expect(manifest.buildings.map((b) => b.id)).toContain(building.id);
    expect(manifest.units.find((u) => u.id === ctx.fx.unitA1)).toMatchObject({ buildingId: building.id, floorLevel: 2 });
  });

  it("rejects a floor beyond the building or without a building (400)", async () => {
    const building = await createBuilding(editor, ctx.fx.devA, 3);
    expect((await send("PATCH", unitUrl(ctx.fx.unitA2), editor, { buildingId: building.id, floorLevel: 3 })).statusCode).toBe(400);
    expect((await send("PATCH", unitUrl(ctx.fx.unitA2), editor, { buildingId: null, floorLevel: 0 })).statusCode).toBe(400);
  });

  it("refuses to drop floors that still hold units (409) and frees units when the building is deleted", async () => {
    const building = await createBuilding();
    expect((await send("PATCH", unitUrl(ctx.fx.unitA3), editor, { buildingId: building.id, floorLevel: 3 })).statusCode).toBe(200);
    const shrink = await send("PATCH", `${ADMIN}/buildings/${building.id}`, editor, { floors: 2 });
    expect(shrink.statusCode).toBe(409);
    expect(shrink.json().error.code).toBe("UNITS_ON_REMOVED_FLOORS");

    expect((await send("DELETE", `${ADMIN}/buildings/${building.id}`, editor)).statusCode).toBe(204);
    expect(Unit.parse((await send("GET", unitUrl(ctx.fx.unitA3), editor)).json())).toMatchObject({ buildingId: null, floorLevel: null });
  });

  it("does not place a unit in another organization's building (404)", async () => {
    const foreign = await createBuilding(ownerB, ctx.fx.devB);
    expect((await send("PATCH", unitUrl(ctx.fx.unitA2), editor, { buildingId: foreign.id, floorLevel: 0 })).statusCode).toBe(404);
    expect((await send("POST", `${ADMIN}/developments/${ctx.fx.devA}/units`, editor, { code: "X9", name: "X9", status: "AVAILABLE", price: "1", currency: "EUR", interiorArea: 1, plotArea: 1, terraceArea: 0, bedrooms: 1, bathrooms: 1, floors: 1, unitType: "", sector: "", orientation: null, description: "", meshNames: [], labelPosition: null, buildingId: foreign.id })).statusCode).toBe(404);
  });
});

describe("buildings access control", () => {
  it("requires a session (401) and development:write (403)", async () => {
    expect((await ctx.app.inject({ method: "POST", url: list(), payload: { code: "Z", name: "Z", floors: 1 } })).statusCode).toBe(401);
    expect((await send("POST", list(), viewer, { code: "Z", name: "Z", floors: 1 })).statusCode).toBe(403);
  });

  it("hides org A buildings from org B (404) and leaves them unchanged", async () => {
    const building = await createBuilding();
    const attempts = await Promise.all([
      send("GET", list(), ownerB),
      send("POST", list(), ownerB, { code: "P", name: "P", floors: 1 }),
      send("PATCH", `${ADMIN}/buildings/${building.id}`, ownerB, { name: "Pwned" }),
      send("DELETE", `${ADMIN}/buildings/${building.id}`, ownerB),
    ]);
    for (const res of attempts) expect(res.statusCode).toBe(404);
    const after = (await send("GET", list(), editor)).json() as Building[];
    expect(after.find((b) => b.id === building.id)?.name).toBe(building.name);
  });
});
