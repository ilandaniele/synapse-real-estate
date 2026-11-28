import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DevelopmentManifest, PaymentPlan } from "@synapse/contracts";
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
const list = () => `${ADMIN}/developments/${ctx.fx.devA}/payment-plans`;
const body = { name: "Financiación en obra", downPaymentPercent: 30, installments: 24, sortOrder: 1 };

describe("payment plans CRUD", () => {
  it("creates, updates and deletes a plan", async () => {
    const created = await send("POST", list(), editor, body);
    expect(created.statusCode).toBe(201);
    const plan = PaymentPlan.parse(created.json());
    expect(plan).toMatchObject({ ...body, description: "" });

    const patched = await send("PATCH", `${ADMIN}/payment-plans/${plan.id}`, editor, { installments: 36, description: "Sin interés" });
    expect(patched.json()).toMatchObject({ downPaymentPercent: 30, installments: 36, description: "Sin interés" });

    expect((await send("DELETE", `${ADMIN}/payment-plans/${plan.id}`, editor)).statusCode).toBe(204);
    expect((await send("DELETE", `${ADMIN}/payment-plans/${plan.id}`, editor)).statusCode).toBe(404);
  });

  it("validates percent, installments and name", async () => {
    for (const invalid of [{ name: " " }, { downPaymentPercent: -1 }, { downPaymentPercent: 101 }, { downPaymentPercent: 12.5 }, { installments: 361 }, { installments: -2 }]) {
      expect((await send("POST", list(), editor, { ...body, ...invalid })).statusCode, JSON.stringify(invalid)).toBe(400);
    }
  });

  it("lists by display order and publishes the plans in the manifest", async () => {
    await send("POST", list(), editor, { name: "Contado", downPaymentPercent: 100, installments: 0, sortOrder: 0 });
    const orders = (await send("GET", list(), editor)).json().map((p: PaymentPlan) => p.sortOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));

    expect((await send("POST", `${ADMIN}/developments/${ctx.fx.devA}/publish`, owner)).statusCode).toBe(201);
    const manifest = DevelopmentManifest.parse((await ctx.app.inject({ method: "GET", url: "/api/v1/public/developments/dev-a/manifest" })).json());
    expect(manifest.paymentPlans.map((p) => p.name)).toContain("Contado");
  });
});

describe("payment plans access control", () => {
  it("requires a session (401) and development:write (403)", async () => {
    expect((await ctx.app.inject({ method: "POST", url: list(), payload: body })).statusCode).toBe(401);
    expect((await send("POST", list(), viewer, body)).statusCode).toBe(403);
  });

  it("hides org A plans from org B (404) and leaves them unchanged", async () => {
    const plan = PaymentPlan.parse((await send("POST", list(), editor, body)).json());
    const attempts = await Promise.all([
      send("GET", list(), ownerB),
      send("POST", list(), ownerB, body),
      send("PATCH", `${ADMIN}/payment-plans/${plan.id}`, ownerB, { name: "Pwned" }),
      send("DELETE", `${ADMIN}/payment-plans/${plan.id}`, ownerB),
    ]);
    for (const res of attempts) expect(res.statusCode).toBe(404);
    const after = (await send("GET", list(), editor)).json() as PaymentPlan[];
    expect(after.find((p) => p.id === plan.id)?.name).toBe("Financiación en obra");
  });
});
