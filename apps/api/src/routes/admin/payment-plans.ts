import { and, asc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { PaymentPlanInput, PaymentPlanPatch } from "@synapse/contracts";
import { paymentPlans, type Db } from "@synapse/db";
import { audit, changedKeys } from "../../lib/audit";
import { session } from "../../lib/auth";
import { notFound } from "../../lib/errors";
import { paymentPlanToContract } from "../../lib/mappers";
import { IdParams } from "../../lib/params";
import { findDevelopment } from "./developments";

async function findPaymentPlan(db: Db, organizationId: string, id: string) {
  const [row] = await db
    .select()
    .from(paymentPlans)
    .where(and(eq(paymentPlans.id, id), eq(paymentPlans.organizationId, organizationId)));
  if (!row) throw notFound("Payment plan");
  return row;
}

export default async function paymentPlanRoutes(app: FastifyInstance) {
  app.get("/developments/:id/payment-plans", { preHandler: app.requireAuth("development:read") }, async (request) => {
    const { organizationId } = session(request);
    const { id } = IdParams.parse(request.params);
    await findDevelopment(app, organizationId, id);
    const rows = await app.db
      .select()
      .from(paymentPlans)
      .where(and(eq(paymentPlans.developmentId, id), eq(paymentPlans.organizationId, organizationId)))
      .orderBy(asc(paymentPlans.sortOrder), asc(paymentPlans.name));
    return rows.map(paymentPlanToContract);
  });

  app.post("/developments/:id/payment-plans", { preHandler: app.requireAuth("development:write") }, async (request, reply) => {
    const actor = session(request);
    const { id: developmentId } = IdParams.parse(request.params);
    const fields = PaymentPlanInput.parse(request.body);
    await findDevelopment(app, actor.organizationId, developmentId);
    const row = await app.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(paymentPlans)
        .values({ ...fields, organizationId: actor.organizationId, developmentId })
        .returning();
      await audit(tx, actor, "payment_plan.create", "payment_plan", created!.id, { developmentId });
      return created!;
    });
    return reply.status(201).send(paymentPlanToContract(row));
  });

  app.patch("/payment-plans/:id", { preHandler: app.requireAuth("development:write") }, async (request) => {
    const actor = session(request);
    const { id } = IdParams.parse(request.params);
    const set = PaymentPlanPatch.parse(request.body);
    const current = await findPaymentPlan(app.db, actor.organizationId, id);
    const row = await app.db.transaction(async (tx) => {
      const [updated] =
        Object.keys(set).length > 0
          ? await tx
              .update(paymentPlans)
              .set(set)
              .where(and(eq(paymentPlans.id, id), eq(paymentPlans.organizationId, actor.organizationId)))
              .returning()
          : [current];
      await audit(tx, actor, "payment_plan.update", "payment_plan", id, { fields: changedKeys(set) });
      return updated!;
    });
    return paymentPlanToContract(row);
  });

  app.delete("/payment-plans/:id", { preHandler: app.requireAuth("development:write") }, async (request, reply) => {
    const actor = session(request);
    const { id } = IdParams.parse(request.params);
    const current = await findPaymentPlan(app.db, actor.organizationId, id);
    await app.db.transaction(async (tx) => {
      await tx.delete(paymentPlans).where(and(eq(paymentPlans.id, id), eq(paymentPlans.organizationId, actor.organizationId)));
      await audit(tx, actor, "payment_plan.delete", "payment_plan", id, { developmentId: current.developmentId });
    });
    return reply.status(204).send();
  });
}
