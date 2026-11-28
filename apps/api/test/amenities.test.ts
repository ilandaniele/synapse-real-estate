import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Amenity, DevelopmentManifest } from "@synapse/contracts";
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
const list = () => `${ADMIN}/developments/${ctx.fx.devA}/amenities`;
const body = { name: "Piscina", sortOrder: 2, imageUrl: "/media/demo/gallery/b.jpg" };

describe("amenities CRUD", () => {
  it("creates, updates and deletes an amenity", async () => {
    const created = await send("POST", list(), editor, body);
    expect(created.statusCode).toBe(201);
    const amenity = Amenity.parse(created.json());
    expect(amenity).toMatchObject({ name: "Piscina", sortOrder: 2, description: "" });
    expect(amenity.imageUrl).toMatch(/\/media\/demo\/gallery\/b\.jpg$/);

    const patched = await send("PATCH", `${ADMIN}/amenities/${amenity.id}`, editor, { description: "Climatizada" });
    expect(patched.json()).toMatchObject({ name: "Piscina", description: "Climatizada" });

    expect((await send("DELETE", `${ADMIN}/amenities/${amenity.id}`, editor)).statusCode).toBe(204);
    expect((await send("DELETE", `${ADMIN}/amenities/${amenity.id}`, editor)).statusCode).toBe(404);
  });

  it("stores an optional marker position in the masterplan and clears it", async () => {
    const created = await send("POST", list(), editor, { name: "Club", markerPosition: [12.5, 3, -40] });
    expect(created.statusCode).toBe(201);
    const amenity = Amenity.parse(created.json());
    expect(amenity.markerPosition).toEqual([12.5, 3, -40]);
    for (const invalid of [[1, 2], [1, 2, "x"], [0, 0, 20000]]) {
      expect((await send("PATCH", `${ADMIN}/amenities/${amenity.id}`, editor, { markerPosition: invalid })).statusCode, JSON.stringify(invalid)).toBe(400);
    }
    const cleared = await send("PATCH", `${ADMIN}/amenities/${amenity.id}`, editor, { markerPosition: null });
    expect(cleared.json()).toMatchObject({ markerPosition: null });
  });

  it("accepts an amenity without a photo", async () => {
    const res = await send("POST", list(), editor, { name: "Gimnasio" });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ imageUrl: null, sortOrder: 0 });
  });

  it("validates name, order and image path", async () => {
    for (const invalid of [{ name: " " }, { sortOrder: -1 }, { sortOrder: 1.5 }, { imageUrl: "javascript:alert(1)" }]) {
      expect((await send("POST", list(), editor, { ...body, ...invalid })).statusCode, JSON.stringify(invalid)).toBe(400);
    }
  });

  it("lists by display order and publishes them in the manifest", async () => {
    await send("POST", list(), editor, { name: "Coworking", sortOrder: 0 });
    const orders = (await send("GET", list(), editor)).json().map((a: Amenity) => a.sortOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));

    expect((await send("POST", `${ADMIN}/developments/${ctx.fx.devA}/publish`, owner)).statusCode).toBe(201);
    const manifest = DevelopmentManifest.parse((await ctx.app.inject({ method: "GET", url: "/api/v1/public/developments/dev-a/manifest" })).json());
    expect(manifest.amenities.map((a) => a.name)).toContain("Coworking");
  });
});

describe("amenities access control", () => {
  it("requires a session (401) and development:write (403)", async () => {
    expect((await ctx.app.inject({ method: "POST", url: list(), payload: body })).statusCode).toBe(401);
    expect((await send("POST", list(), viewer, body)).statusCode).toBe(403);
  });

  it("hides org A amenities from org B (404) and leaves them unchanged", async () => {
    const amenity = Amenity.parse((await send("POST", list(), editor, body)).json());
    const attempts = await Promise.all([
      send("GET", list(), ownerB),
      send("POST", list(), ownerB, body),
      send("PATCH", `${ADMIN}/amenities/${amenity.id}`, ownerB, { name: "Pwned" }),
      send("DELETE", `${ADMIN}/amenities/${amenity.id}`, ownerB),
    ]);
    for (const res of attempts) expect(res.statusCode).toBe(404);
    const after = (await send("GET", list(), editor)).json() as Amenity[];
    expect(after.find((a) => a.id === amenity.id)?.name).toBe("Piscina");
  });
});
