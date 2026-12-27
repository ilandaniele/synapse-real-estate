import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { ReservationCreated } from "@synapse/contracts";
import { reservations, units, users } from "@synapse/db";
import type { MailMessage } from "../src/lib/mailer";
import { stripeSignatureHeader } from "../src/lib/stripe";
import { createTestContext, EMAILS, type TestContext } from "./helpers";

const PUBLIC = "/api/v1/public";
const WEBHOOK_SECRET = "whsec_test_secret_for_unit_tests";
const SALES_TEAM = [EMAILS.editor, EMAILS.owner, EMAILS.sales].sort();

const outbox: MailMessage[] = [];
let failingRecipient: string | null = null;
const mailer = {
  async send(message: MailMessage) {
    if (message.to === failingRecipient) throw new Error("mailbox unavailable");
    outbox.push(message);
  },
};
const recipients = () => outbox.map((message) => message.to).sort();

let mock: TestContext;
let stripe: TestContext;
beforeAll(async () => {
  mock = await createTestContext({ mailer });
  stripe = await createTestContext({
    mailer,
    config: { paymentProvider: "stripe", stripe: { secretKey: "sk_test_dummy", webhookSecret: WEBHOOK_SECRET, apiUrl: "http://stripe.invalid" } },
    paymentGateway: { createCheckout: async () => ({ sessionId: "cs_1", url: "https://checkout.stripe.com/c/pay/cs_1" }) },
  });
});
afterAll(async () => {
  await mock.close();
  await stripe.close();
});
beforeEach(async () => {
  outbox.length = 0;
  failingRecipient = null;
  for (const ctx of [mock, stripe]) {
    await ctx.db.delete(reservations);
    await ctx.db.update(units).set({ status: "AVAILABLE" }).where(eq(units.id, ctx.fx.unitA1));
  }
});

const person = { developmentSlug: "dev-a", name: "Carla Compradora", email: "carla@example.com", phone: "+34 600 000 000", consent: true };
const sendLead = (overrides: Record<string, unknown> = {}) =>
  mock.app.inject({ method: "POST", url: `${PUBLIC}/leads`, payload: { ...person, message: "Quiero visitar la villa", ...overrides } });

async function reserve(ctx: TestContext) {
  const res = await ctx.app.inject({ method: "POST", url: `${PUBLIC}/reservations`, payload: { ...person, unitId: ctx.fx.unitA1 } });
  return ReservationCreated.parse(res.json());
}

function stripePaid(reservationId: string) {
  const event = { id: "evt_1", type: "checkout.session.completed", data: { object: { id: "cs_1", payment_status: "paid", metadata: { reservationId } } } };
  const payload = Buffer.from(JSON.stringify(event));
  return stripe.app.inject({
    method: "POST",
    url: `${PUBLIC}/reservations/stripe/webhook`,
    headers: { "content-type": "application/json", "stripe-signature": stripeSignatureHeader(WEBHOOK_SECRET, payload) },
    payload,
  });
}

describe("email alert for a new lead", () => {
  it("reaches every member who can read leads, and nobody else", async () => {
    expect((await sendLead({ unitId: mock.fx.unitA1 })).statusCode).toBe(201);
    await expect.poll(recipients).toEqual(SALES_TEAM);
    expect(outbox[0]!.subject).toBe("Nueva consulta en Desarrollo A");
    for (const detail of ["Carla Compradora", "carla@example.com", "+34 600 000 000", "Unidad: V1", "Quiero visitar la villa", "http://localhost:3001/leads"]) {
      expect(outbox[0]!.text).toContain(detail);
    }
  });

  it("describes the property of a valuation request", async () => {
    await sendLead({ kind: "VALUATION", valuation: { address: "Calle Falsa 123", propertyType: "SINGLE_HOUSE", area: 120 } });
    await expect.poll(recipients).toEqual(SALES_TEAM);
    expect(outbox[0]!.subject).toBe("Nuevo pedido de cotización en Desarrollo A");
    expect(outbox[0]!.text).toContain("Calle Falsa 123, 120 m²");
  });

  it("skips demo accounts and still reaches the rest when one mailbox fails", async () => {
    await mock.db.update(users).set({ email: "owner@synapse.local" }).where(eq(users.email, EMAILS.owner));
    failingRecipient = EMAILS.editor;
    try {
      expect((await sendLead()).statusCode).toBe(201);
      await expect.poll(recipients).toEqual([EMAILS.sales]);
    } finally {
      await mock.db.update(users).set({ email: EMAILS.owner }).where(eq(users.email, "owner@synapse.local"));
    }
  });

  it("sends nothing for a rejected or honeypot submission", async () => {
    await sendLead({ consent: false });
    await sendLead({ website: "http://spam.example" });
    await sendLead({ message: "única consulta válida" });
    await expect.poll(recipients).toEqual(SALES_TEAM);
    expect(outbox.every((message) => message.text.includes("única consulta válida"))).toBe(true);
  });
});

describe("email alert for a paid reservation", () => {
  it("is sent once the deposit is paid, not when the checkout starts or the card is declined", async () => {
    const { id, checkoutToken } = await reserve(mock);
    const pay = (outcome: string) =>
      mock.app.inject({ method: "POST", url: `${PUBLIC}/reservations/${id}/mock-payment`, payload: { checkoutToken, outcome } });
    expect((await pay("decline")).statusCode).toBe(402);
    expect((await pay("approve")).statusCode).toBe(200);
    await expect.poll(recipients).toEqual(SALES_TEAM);
    expect(outbox[0]!.subject).toBe("Nueva reserva pagada: V1 en Desarrollo A");
    for (const detail of ["Carla Compradora", "Seña: EUR 3000.00", "http://localhost:3001/reservations"]) expect(outbox[0]!.text).toContain(detail);
  });

  it("is sent once for a Stripe payment, even when Stripe repeats the event", async () => {
    const { id } = await reserve(stripe);
    expect((await stripePaid(id)).statusCode).toBe(200);
    await expect.poll(recipients).toEqual(SALES_TEAM);
    expect((await stripePaid(id)).statusCode).toBe(200);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(recipients()).toEqual(SALES_TEAM);
  });

  it("asks for a refund when the unit was taken before the payment landed", async () => {
    const { id } = await reserve(stripe);
    await stripe.db.update(units).set({ status: "SOLD" }).where(eq(units.id, stripe.fx.unitA1));
    await stripePaid(id);
    await expect.poll(recipients).toEqual(SALES_TEAM);
    expect(outbox[0]!.subject).toBe("Devolver seña: V1 ya no estaba disponible");
    expect(outbox[0]!.text).toContain("devolver el dinero desde Stripe");
  });
});
