import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buyerPasswordResets, buyers } from "@synapse/db";
import type { MailMessage } from "../src/lib/mailer";
import { createTestContext, EMAILS, type TestContext } from "./helpers";

const BUYER = "/api/v1/buyer";
const OLD_PASSWORD = "buyer-password-123";
const NEW_PASSWORD = "buyer-password-456";
const RESET_LINK = /https:\/\/example\.test\/cuenta\/nueva-contrasena#token=([\w-]+)/;

const outbox: MailMessage[] = [];
let ctx: TestContext;

const post = (path: string, payload: object) => ctx.app.inject({ method: "POST", url: `${BUYER}${path}`, payload });
const login = (email: string, password: string) => post("/login", { email, password });
const requestReset = (email: string) => post("/password-reset/request", { email });
const confirmReset = (token: string, password = NEW_PASSWORD) => post("/password-reset/confirm", { token, password });

async function register(email: string): Promise<string> {
  const res = await post("/register", { name: "Ana Compradora", email, password: OLD_PASSWORD });
  expect(res.statusCode).toBe(201);
  return String(res.headers["set-cookie"]).split(";")[0]!;
}

async function resetToken(email: string): Promise<string> {
  expect((await requestReset(email)).statusCode).toBe(202);
  const token = outbox.at(-1)?.text.match(RESET_LINK)?.[1];
  if (!token) throw new Error("no reset link sent");
  return token;
}

beforeAll(async () => {
  ctx = await createTestContext({
    mailer: { send: async (message) => void outbox.push(message) },
    config: { showroomPublicUrl: "https://example.test" },
  });
});
afterAll(() => ctx.close());
beforeEach(() => {
  outbox.length = 0;
});

describe("buyer password reset", () => {
  it("changes the password, verifies the email and signs out the open sessions", async () => {
    const session = await register("ana@example.test");
    const token = await resetToken("ANA@example.test");
    expect(outbox[0]!.to).toBe("ana@example.test");
    const [stored] = await ctx.db.select().from(buyerPasswordResets);
    expect(stored!.tokenHash).not.toContain(token);

    expect((await confirmReset(token)).statusCode).toBe(204);
    expect((await ctx.app.inject({ method: "GET", url: `${BUYER}/me`, headers: { cookie: session } })).statusCode).toBe(401);
    expect((await login("ana@example.test", OLD_PASSWORD)).statusCode).toBe(401);
    expect((await login("ana@example.test", NEW_PASSWORD)).statusCode).toBe(200);
    const [buyer] = await ctx.db.select().from(buyers).where(eq(buyers.email, "ana@example.test"));
    expect(buyer!.emailVerifiedAt).toBeInstanceOf(Date);
  });

  it("answers the same for an unknown or staff email and sends nothing", async () => {
    await register("known@example.test");
    const known = await requestReset("known@example.test");
    outbox.length = 0;
    for (const email of ["nobody@example.test", EMAILS.owner]) {
      const res = await requestReset(email);
      expect(res.statusCode).toBe(known.statusCode);
      expect(res.body).toBe(known.body);
    }
    expect(outbox).toHaveLength(0);
  });

  it("uses each link once and burns the other open ones", async () => {
    await register("twice@example.test");
    const older = await resetToken("twice@example.test");
    const newer = await resetToken("twice@example.test");
    expect((await confirmReset(newer)).statusCode).toBe(204);
    expect((await confirmReset(newer)).statusCode).toBe(400);
    expect((await confirmReset(older)).statusCode).toBe(400);
  });

  it("rejects an expired link and a short password", async () => {
    await register("late@example.test");
    const token = await resetToken("late@example.test");
    expect((await confirmReset(token, "short")).statusCode).toBe(400);
    await ctx.db.update(buyerPasswordResets).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await confirmReset(token)).statusCode).toBe(400);
    expect((await login("late@example.test", OLD_PASSWORD)).statusCode).toBe(200);
  });

  it("does not accept a buyer link on the staff endpoint", async () => {
    await register("cross@example.test");
    const token = await resetToken("cross@example.test");
    const res = await ctx.app.inject({ method: "POST", url: "/api/v1/auth/password-reset/confirm", payload: { token, password: NEW_PASSWORD } });
    expect(res.statusCode).toBe(400);
  });

  it("limits requests per IP", async () => {
    const limited = await createTestContext({ rateLimit: { login: 2 } });
    try {
      const codes: number[] = [];
      for (let i = 0; i < 3; i++) {
        codes.push((await limited.app.inject({ method: "POST", url: `${BUYER}/password-reset/request`, payload: { email: "x@example.test" } })).statusCode);
      }
      expect(codes.at(-1)).toBe(429);
    } finally {
      await limited.close();
    }
  });
});
