import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { Building, Unit } from "@synapse/contracts";
import { auditEvents, unitAvailabilityHistory } from "@synapse/db";
import { ADMIN, createTestContext, EMAILS, type TestContext } from "./helpers";

let ctx: TestContext;
let editor: string;
let sales: string;
let ownerB: string;
beforeAll(async () => {
  ctx = await createTestContext();
  [editor, sales, ownerB] = await Promise.all([ctx.login(EMAILS.editor), ctx.login(EMAILS.sales), ctx.login(EMAILS.ownerB)]);
});
afterAll(() => ctx.close());

const bulk = (cookie: string | undefined, payload: object, devId = ctx.fx.devA) =>
  ctx.app.inject({ method: "PATCH", url: `${ADMIN}/developments/${devId}/units`, headers: cookie ? { cookie } : {}, payload });

describe("bulk unit editing", () => {
  it("updates price, visibility and status of several units at once and records the status history", async () => {
    const res = await bulk(editor, {
      units: [
        { id: ctx.fx.unitA1, price: "123456.50", status: "SOLD" },
        { id: ctx.fx.unitA3, priceVisible: false },
      ],
    });
    expect(res.statusCode).toBe(200);
    const units = Unit.array().parse(res.json());
    expect(units.find((u) => u.id === ctx.fx.unitA1)).toMatchObject({ price: "123456.50", status: "SOLD" });
    expect(units.find((u) => u.id === ctx.fx.unitA3)).toMatchObject({ priceVisible: false, status: "RESERVED" });

    const history = await ctx.db.select().from(unitAvailabilityHistory).where(eq(unitAvailabilityHistory.unitId, ctx.fx.unitA1));
    expect(history.map((h) => h.toStatus)).toContain("SOLD");
    const audit = await ctx.db.select().from(auditEvents).where(eq(auditEvents.action, "unit.bulk_update"));
    expect(audit).toHaveLength(1);
  });

  it("applies nothing when one transition is invalid (409)", async () => {
    const res = await bulk(editor, {
      units: [
        { id: ctx.fx.unitA2, price: "1.00" },
        { id: ctx.fx.unitA3, status: "BLOCKED" },
      ],
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("INVALID_TRANSITION");
    const unit = Unit.parse((await ctx.app.inject({ method: "GET", url: `${ADMIN}/units/${ctx.fx.unitA2}`, headers: { cookie: editor } })).json());
    expect(unit.price).not.toBe("1.00");
  });

  it("validates the body (400)", async () => {
    for (const invalid of [{ units: [] }, { units: [{ id: ctx.fx.unitA1, price: "1.234" }] }, { units: [{ id: ctx.fx.unitA1 }, { id: ctx.fx.unitA1 }] }, { units: Array.from({ length: 201 }, () => ({ id: ctx.fx.unitA1 })) }]) {
      expect((await bulk(editor, invalid)).statusCode).toBe(400);
    }
  });

  it("requires a session (401) and unit:write (403)", async () => {
    expect((await bulk(undefined, { units: [{ id: ctx.fx.unitA1, price: "1.00" }] })).statusCode).toBe(401);
    expect((await bulk(sales, { units: [{ id: ctx.fx.unitA1, price: "1.00" }] })).statusCode).toBe(403);
  });

  it("moves units between floors of their building and rejects floors outside it or units without a building (400)", async () => {
    const created = await ctx.app.inject({ method: "POST", url: `${ADMIN}/developments/${ctx.fx.devA}/buildings`, headers: { cookie: editor }, payload: { code: "TB", name: "Torre B", floors: 3 } });
    const buildingId = Building.parse(created.json()).id;
    const placed = await ctx.app.inject({ method: "PATCH", url: `${ADMIN}/units/${ctx.fx.unitA2}`, headers: { cookie: editor }, payload: { buildingId, floorLevel: 0 } });
    expect(placed.statusCode).toBe(200);

    const moved = await bulk(editor, { units: [{ id: ctx.fx.unitA2, floorLevel: 2 }] });
    expect(moved.statusCode).toBe(200);
    expect(Unit.array().parse(moved.json()).find((u) => u.id === ctx.fx.unitA2)).toMatchObject({ buildingId, floorLevel: 2 });

    expect((await bulk(editor, { units: [{ id: ctx.fx.unitA2, floorLevel: 3, price: "9.00" }] })).statusCode).toBe(400);
    expect((await bulk(editor, { units: [{ id: ctx.fx.unitA1, floorLevel: 0 }] })).statusCode).toBe(400);
    for (const invalid of [-1, 1.5, "2"]) expect((await bulk(editor, { units: [{ id: ctx.fx.unitA2, floorLevel: invalid }] })).statusCode).toBe(400);
    const unit = Unit.parse((await ctx.app.inject({ method: "GET", url: `${ADMIN}/units/${ctx.fx.unitA2}`, headers: { cookie: editor } })).json());
    expect(unit).toMatchObject({ floorLevel: 2 });
    expect(unit.price).not.toBe("9.00");
  });

  it("does not touch units of another development or organization (404)", async () => {
    expect((await bulk(ownerB, { units: [{ id: ctx.fx.unitA1, price: "1.00" }] }, ctx.fx.devB)).statusCode).toBe(404);
    expect((await bulk(editor, { units: [{ id: ctx.fx.unitB1, price: "1.00" }] })).statusCode).toBe(404);
    expect((await bulk(editor, { units: [{ id: ctx.fx.unitA1, price: "1.00" }] }, ctx.fx.devB)).statusCode).toBe(404);
  });
});
