import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConstructionUpdate, DevelopmentManifest } from "@synapse/contracts";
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
const list = () => `${ADMIN}/developments/${ctx.fx.devA}/construction-updates`;
const body = { day: "2026-03-15", percent: 40, title: "Estructura terminada", imageUrl: "/media/demo/gallery/b.jpg" };

describe("construction updates CRUD", () => {
  it("creates, updates and deletes an entry", async () => {
    const created = await send("POST", list(), editor, body);
    expect(created.statusCode).toBe(201);
    const entry = ConstructionUpdate.parse(created.json());
    expect(entry).toMatchObject({ day: "2026-03-15", percent: 40, title: "Estructura terminada", description: "" });
    expect(entry.imageUrl).toMatch(/\/media\/demo\/gallery\/b\.jpg$/);

    const patched = await send("PATCH", `${ADMIN}/construction-updates/${entry.id}`, editor, { percent: 45 });
    expect(patched.json()).toMatchObject({ percent: 45, title: "Estructura terminada", day: "2026-03-15" });

    expect((await send("DELETE", `${ADMIN}/construction-updates/${entry.id}`, editor)).statusCode).toBe(204);
    expect((await send("DELETE", `${ADMIN}/construction-updates/${entry.id}`, editor)).statusCode).toBe(404);
  });

  it("accepts an entry without a photo", async () => {
    const res = await send("POST", list(), editor, { day: "2026-01-10", percent: 5, title: "Movimiento de suelos" });
    expect(res.statusCode).toBe(201);
    expect(res.json().imageUrl).toBeNull();
  });

  it("validates day, percent, title and image path", async () => {
    for (const invalid of [{ day: "15/03/2026" }, { percent: 101 }, { percent: 12.5 }, { title: " " }, { imageUrl: "javascript:alert(1)" }]) {
      expect((await send("POST", list(), editor, { ...body, ...invalid })).statusCode, JSON.stringify(invalid)).toBe(400);
    }
  });

  it("lists newest first and publishes them in the manifest", async () => {
    await send("POST", list(), editor, { day: "2026-05-01", percent: 70, title: "Cerramientos" });
    const days = (await send("GET", list(), editor)).json().map((c: ConstructionUpdate) => c.day);
    expect(days).toEqual([...days].sort().reverse());

    expect((await send("POST", `${ADMIN}/developments/${ctx.fx.devA}/publish`, owner)).statusCode).toBe(201);
    const manifest = DevelopmentManifest.parse((await ctx.app.inject({ method: "GET", url: "/api/v1/public/developments/dev-a/manifest" })).json());
    expect(manifest.constructionUpdates[0]).toMatchObject({ day: "2026-05-01", percent: 70 });
  });
});

describe("construction updates access control", () => {
  it("requires a session (401) and development:write (403)", async () => {
    expect((await ctx.app.inject({ method: "POST", url: list(), payload: body })).statusCode).toBe(401);
    expect((await send("POST", list(), viewer, body)).statusCode).toBe(403);
  });

  it("hides org A entries from org B (404) and leaves them unchanged", async () => {
    const entry = ConstructionUpdate.parse((await send("POST", list(), editor, body)).json());
    const attempts = await Promise.all([
      send("GET", list(), ownerB),
      send("POST", list(), ownerB, body),
      send("PATCH", `${ADMIN}/construction-updates/${entry.id}`, ownerB, { title: "Pwned" }),
      send("DELETE", `${ADMIN}/construction-updates/${entry.id}`, ownerB),
    ]);
    for (const res of attempts) expect(res.statusCode).toBe(404);
    const after = (await send("GET", list(), editor)).json() as ConstructionUpdate[];
    expect(after.find((c) => c.id === entry.id)?.title).toBe("Estructura terminada");
  });
});
