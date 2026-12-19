import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { salesInquiries } from "@synapse/db";
import type { MailMessage } from "../src/lib/mailer";
import { createTestContext, type TestContext } from "./helpers";

const URL = "/api/v1/public/sales-inquiries";
const INBOX = "ventas@synapse.example";
const outbox: MailMessage[] = [];

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext({ config: { salesInboxEmail: INBOX }, mailer: { send: async (message) => void outbox.push(message) } });
});
afterAll(() => ctx.close());

const body = (overrides: Record<string, unknown> = {}) => ({
  name: "Marta Gómez",
  company: "Desarrollos del Sur",
  email: "Marta@Example.com",
  phone: "+54 9 291 555 0000",
  profile: "Desarrolladora",
  message: "Queremos el plan Profesional para 3 edificios",
  consent: true,
  ...overrides,
});
const post = (payload: object, c: TestContext = ctx) => c.app.inject({ method: "POST", url: URL, payload });

describe("Synapse sales inquiries", () => {
  it("stores the request with a hashed IP and emails the sales inbox", async () => {
    const res = await post(body());
    expect(res.statusCode).toBe(201);
    const { id } = res.json() as { id: string };
    const [row] = await ctx.db.select().from(salesInquiries).where(eq(salesInquiries.id, id));
    expect(row).toMatchObject({ company: "Desarrollos del Sur", email: "marta@example.com", phone: "+54 9 291 555 0000", profile: "Desarrolladora" });
    expect(row!.ipHash).toMatch(/^[0-9a-f]{64}$/);
    await expect.poll(() => outbox.length).toBe(1);
    expect(outbox[0]).toMatchObject({ to: INBOX, subject: "Nueva consulta de Desarrollos del Sur" });
    expect(outbox[0]!.text).toContain("Queremos el plan Profesional");
    expect(outbox[0]!.text).toContain("Rubro: Desarrolladora");
  });

  it("rejects missing consent, a bad email or phone and a missing company with 400", async () => {
    for (const invalid of [{ consent: false }, { email: "no-es-mail" }, { phone: "llamame" }, { company: "" }, { profile: "Escribano" }]) {
      const res = await post(body(invalid));
      expect(res.statusCode, JSON.stringify(invalid)).toBe(400);
    }
  });

  it("silently accepts and drops honeypot submissions", async () => {
    const before = (await ctx.db.select({ id: salesInquiries.id }).from(salesInquiries)).length;
    const res = await post(body({ website: "http://spam.example" }));
    expect(res.statusCode).toBe(202);
    expect((await ctx.db.select({ id: salesInquiries.id }).from(salesInquiries)).length).toBe(before);
  });

  it("refuses writes from an origin outside the allow-list", async () => {
    const res = await ctx.app.inject({ method: "POST", url: URL, payload: body(), headers: { origin: "https://evil.example" } });
    expect(res.statusCode).toBe(403);
  });

  it("rate limits per IP with 429", async () => {
    const limited = await createTestContext({ rateLimit: { leads: 2 } });
    try {
      const codes = [];
      for (let i = 0; i < 3; i++) codes.push((await post(body(), limited)).statusCode);
      expect(codes).toEqual([201, 201, 429]);
    } finally {
      await limited.close();
    }
  });
});
