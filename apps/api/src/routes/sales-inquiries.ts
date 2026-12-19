import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { SalesInquiryInput } from "@synapse/contracts";
import { salesInquiries } from "@synapse/db";
import { hashIp } from "../lib/auth";
import { salesInquiryEmail } from "../lib/emails";
import { isHoneypotFilled } from "../lib/honeypot";

export default async function salesInquiryRoutes(app: FastifyInstance, opts: { rateLimit: number }) {
  app.post("/", { config: { rateLimit: { max: opts.rateLimit, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (isHoneypotFilled(request.body)) return reply.status(202).send({ accepted: true });
    const input = SalesInquiryInput.parse(request.body);
    const inquiry = {
      id: randomUUID(),
      name: input.name,
      company: input.company,
      email: input.email.toLowerCase(),
      phone: input.phone,
      profile: input.profile ?? null,
      message: input.message || null,
      ipHash: hashIp(request.ip, app.config.sessionSecret),
      userAgent: (request.headers["user-agent"] ?? "").slice(0, 255) || null,
    };
    await app.db.insert(salesInquiries).values(inquiry);
    const mailer = app.mailer;
    const inbox = app.config.salesInboxEmail;
    if (mailer && inbox) {
      mailer.send(salesInquiryEmail(inbox, input)).catch((err: unknown) => request.log.error({ err }, "sales inquiry email failed"));
    }
    return reply.status(201).send({ id: inquiry.id });
  });
}
