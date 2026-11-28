import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Scene } from "@synapse/contracts";
import { ADMIN, createTestContext, EMAILS, type TestContext } from "./helpers";

let ctx: TestContext;
let editor: string;
let ownerB: string;
beforeAll(async () => {
  ctx = await createTestContext();
  [editor, ownerB] = await Promise.all([ctx.login(EMAILS.editor), ctx.login(EMAILS.ownerB)]);
});
afterAll(() => ctx.close());

const send = (method: "POST" | "PATCH", url: string, cookie: string, payload: object) => ctx.app.inject({ method, url, headers: { cookie }, payload });
const createScene = (cookie: string, body: object) => send("POST", `${ADMIN}/developments/${ctx.fx.devA}/scenes`, cookie, { unitId: null, panoramaUrl: "/media/demo/panoramas/living-porcelanato.jpg", ...body });
const patchScene = (id: string, cookie: string, body: object) => send("PATCH", `${ADMIN}/scenes/${id}`, cookie, body);

let variantId: string;

describe("scene material variants", () => {
  it("creates a variant that inherits the unit of its base scene", async () => {
    const res = await createScene(editor, { slug: "living-porcelanato", name: "Living", variantOf: ctx.fx.sceneA1, variantLabel: "Porcelanato" });
    expect(res.statusCode).toBe(201);
    const variant = Scene.parse(res.json());
    expect(variant).toMatchObject({ variantOf: ctx.fx.sceneA1, variantLabel: "Porcelanato", unitId: ctx.fx.unitA1 });
    variantId = variant.id;
  });

  it("requires a label for a variant (400)", async () => {
    expect((await createScene(editor, { slug: "living-b", name: "Living", variantOf: ctx.fx.sceneA1 })).statusCode).toBe(400);
  });

  it("rejects a base scene from another development or organization (400)", async () => {
    expect((await createScene(editor, { slug: "living-c", name: "Living", variantOf: ctx.fx.sceneB1, variantLabel: "Otro" })).statusCode).toBe(400);
  });

  it("rejects chains: a variant of a variant, or a base with variants becoming one (400)", async () => {
    expect((await createScene(editor, { slug: "living-d", name: "Living", variantOf: variantId, variantLabel: "Otro" })).statusCode).toBe(400);
    expect((await patchScene(ctx.fx.sceneA1, editor, { variantOf: ctx.fx.sceneA2, variantLabel: "Otro" })).statusCode).toBe(400);
    expect((await patchScene(ctx.fx.sceneA2, editor, { variantOf: ctx.fx.sceneA2, variantLabel: "Otro" })).statusCode).toBe(400);
  });

  it("moves the variants along when the base scene changes unit", async () => {
    expect((await patchScene(ctx.fx.sceneA1, editor, { unitId: ctx.fx.unitA3 })).statusCode).toBe(200);
    const res = await ctx.app.inject({ method: "GET", url: `${ADMIN}/scenes/${variantId}`, headers: { cookie: editor } });
    expect(Scene.parse(res.json()).unitId).toBe(ctx.fx.unitA3);
  });

  it("hides another organization's variant (404)", async () => {
    expect((await patchScene(variantId, ownerB, { variantLabel: "Robado" })).statusCode).toBe(404);
  });

  it("rejects a navigation hotspot that points to a variant (400)", async () => {
    const res = await send("POST", `${ADMIN}/scenes/${ctx.fx.sceneA2}/hotspots`, editor, { type: "NAVIGATION", label: "Ir", yaw: 0, pitch: 0, targetSceneId: variantId });
    expect(res.statusCode).toBe(400);
  });

  it("turns a variant back into a regular scene, clearing its label", async () => {
    const res = await patchScene(variantId, editor, { variantOf: null });
    expect(res.statusCode).toBe(200);
    expect(Scene.parse(res.json())).toMatchObject({ variantOf: null, variantLabel: null });
  });
});
