import { and, desc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { ConstructionUpdateInput, ConstructionUpdatePatch } from "@synapse/contracts";
import { constructionUpdates, type Db } from "@synapse/db";
import { audit, changedKeys } from "../../lib/audit";
import { session } from "../../lib/auth";
import { notFound } from "../../lib/errors";
import { resolveImage } from "../../lib/images";
import { constructionUpdateToContract } from "../../lib/mappers";
import { IdParams } from "../../lib/params";
import { findDevelopment } from "./developments";

async function findConstructionUpdate(db: Db, organizationId: string, id: string) {
  const [row] = await db
    .select()
    .from(constructionUpdates)
    .where(and(eq(constructionUpdates.id, id), eq(constructionUpdates.organizationId, organizationId)));
  if (!row) throw notFound("Construction update");
  return row;
}

export default async function constructionUpdateRoutes(app: FastifyInstance) {
  app.get("/developments/:id/construction-updates", { preHandler: app.requireAuth("development:read") }, async (request) => {
    const { organizationId } = session(request);
    const { id } = IdParams.parse(request.params);
    await findDevelopment(app, organizationId, id);
    const rows = await app.db
      .select()
      .from(constructionUpdates)
      .where(and(eq(constructionUpdates.developmentId, id), eq(constructionUpdates.organizationId, organizationId)))
      .orderBy(desc(constructionUpdates.day), desc(constructionUpdates.createdAt));
    return rows.map((c) => constructionUpdateToContract(app.config, c));
  });

  app.post("/developments/:id/construction-updates", { preHandler: app.requireAuth("development:write") }, async (request, reply) => {
    const actor = session(request);
    const { id: developmentId } = IdParams.parse(request.params);
    const { imageAssetId, imageUrl, ...fields } = ConstructionUpdateInput.parse(request.body);
    await findDevelopment(app, actor.organizationId, developmentId);
    const imagePath = (await resolveImage(app, actor.organizationId, { imageAssetId, imageUrl })) ?? null;
    const row = await app.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(constructionUpdates)
        .values({ ...fields, imagePath, organizationId: actor.organizationId, developmentId })
        .returning();
      await audit(tx, actor, "construction_update.create", "construction_update", created!.id, { developmentId });
      return created!;
    });
    return reply.status(201).send(constructionUpdateToContract(app.config, row));
  });

  app.patch("/construction-updates/:id", { preHandler: app.requireAuth("development:write") }, async (request) => {
    const actor = session(request);
    const { id } = IdParams.parse(request.params);
    const { imageAssetId, imageUrl, ...fields } = ConstructionUpdatePatch.parse(request.body);
    const current = await findConstructionUpdate(app.db, actor.organizationId, id);
    const imagePath = await resolveImage(app, actor.organizationId, { imageAssetId, imageUrl });
    const set = { ...fields, ...(imagePath ? { imagePath } : {}) };
    const row = await app.db.transaction(async (tx) => {
      const [updated] =
        Object.keys(set).length > 0
          ? await tx
              .update(constructionUpdates)
              .set(set)
              .where(and(eq(constructionUpdates.id, id), eq(constructionUpdates.organizationId, actor.organizationId)))
              .returning()
          : [current];
      await audit(tx, actor, "construction_update.update", "construction_update", id, { fields: changedKeys(set) });
      return updated!;
    });
    return constructionUpdateToContract(app.config, row);
  });

  app.delete("/construction-updates/:id", { preHandler: app.requireAuth("development:write") }, async (request, reply) => {
    const actor = session(request);
    const { id } = IdParams.parse(request.params);
    const current = await findConstructionUpdate(app.db, actor.organizationId, id);
    await app.db.transaction(async (tx) => {
      await tx.delete(constructionUpdates).where(and(eq(constructionUpdates.id, id), eq(constructionUpdates.organizationId, actor.organizationId)));
      await audit(tx, actor, "construction_update.delete", "construction_update", id, { developmentId: current.developmentId });
    });
    return reply.status(204).send();
  });
}
