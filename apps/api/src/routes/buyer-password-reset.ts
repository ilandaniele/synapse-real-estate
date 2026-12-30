import { and, eq, gt, isNull } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { PasswordResetConfirm, PasswordResetRequest } from "@synapse/contracts";
import { buyerPasswordResets, buyers } from "@synapse/db";
import { passwordResetEmail, tokenLink } from "../lib/emails";
import { badRequest, serviceUnavailable } from "../lib/errors";
import { hashPassword } from "../lib/passwords";
import { expiresIn, hashToken, newToken } from "../lib/tokens";
import type { TokenRouteOptions } from "./invitations";
import { PASSWORD_RESET_TTL_MS } from "./password-reset";

const RESET_PAGE = "cuenta/nueva-contrasena";

export default async function buyerPasswordResetRoutes(app: FastifyInstance, opts: TokenRouteOptions) {
  const config = { rateLimit: { max: opts.credentialRateLimit, timeWindow: "1 minute" } };

  /** Always 202, so the answer does not reveal whether the email has an account. */
  app.post("/password-reset/request", { config }, async (request, reply) => {
    const { email } = PasswordResetRequest.parse(request.body);
    const mailer = app.mailer;
    if (!mailer) throw serviceUnavailable("Email is not configured");
    const [buyer] = await app.db.select({ id: buyers.id, email: buyers.email }).from(buyers).where(eq(buyers.email, email.toLowerCase()));
    if (buyer) {
      const { token, tokenHash } = newToken();
      await app.db.insert(buyerPasswordResets).values({ buyerId: buyer.id, tokenHash, expiresAt: expiresIn(PASSWORD_RESET_TTL_MS) });
      const message = passwordResetEmail(buyer.email, tokenLink(app.config.showroomPublicUrl, RESET_PAGE, token));
      // Not awaited: an SMTP round trip would make known emails measurably slower.
      mailer.send(message).catch((error: unknown) => request.log.error({ err: error }, "buyer password reset email failed"));
    }
    return reply.status(202).send({ ok: true });
  });

  /** Sets the new password, burns every open reset link of the buyer and signs out all sessions. */
  app.post("/password-reset/confirm", { config }, async (request, reply) => {
    const input = PasswordResetConfirm.parse(request.body);
    const passwordHash = await hashPassword(input.password);
    const now = new Date();
    await app.db.transaction(async (tx) => {
      const [reset] = await tx
        .update(buyerPasswordResets)
        .set({ usedAt: now })
        .where(and(eq(buyerPasswordResets.tokenHash, hashToken(input.token)), isNull(buyerPasswordResets.usedAt), gt(buyerPasswordResets.expiresAt, now)))
        .returning({ buyerId: buyerPasswordResets.buyerId });
      if (!reset) throw badRequest("The reset link is invalid or has expired");
      await tx.update(buyerPasswordResets).set({ usedAt: now }).where(and(eq(buyerPasswordResets.buyerId, reset.buyerId), isNull(buyerPasswordResets.usedAt)));
      await tx.update(buyers).set({ passwordHash, sessionsValidAfter: now, emailVerifiedAt: now, updatedAt: now }).where(eq(buyers.id, reset.buyerId));
    });
    reply.header("Cache-Control", "no-store");
    return reply.status(204).send();
  });
}
