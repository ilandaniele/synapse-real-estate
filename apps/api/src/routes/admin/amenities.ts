import { and, asc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { AmenityInput, AmenityPatch } from "@synapse/contracts";
import { amenities, type Db } from "@synapse/db";
import { audit, changedKeys } from "../../lib/audit";
import { session } from "../../lib/auth";
import { notFound } from "../../lib/errors";
import { resolveImage } from "../../lib/images";
import { amenityToContract } from "../../lib/mappers";
import { IdParams } from "../../lib/params";
import { findDevelopment } from "./developments";

async function findAmenity(db: Db, organizationId: string, id: string) {
  const [row] = await db
    .select()
    .from(amenities)
    .where(and(eq(amenities.id, id), eq(amenities.organizationId, organizationId)));
  if (!row) throw notFound("Amenity");
  return row;
}

export default async function amenityRoutes(app: FastifyInstance) {
  app.get("/developments/:id/amenities", { preHandler: app.requireAuth("development:read") }, async (request) => {
    const { organizationId } = session(request);
    const { id } = IdParams.parse(request.params);
    await findDevelopment(app, organizationId, id);
    const rows = await app.db
      .select()
      .from(amenities)
      .where(and(eq(amenities.developmentId, id), eq(amenities.organizationId, organizationId)))
      .orderBy(asc(amenities.sortOrder), asc(amenities.name));
    return rows.map((c) => amenityToContract(app.config, c));
  });

  app.post("/developments/:id/amenities", { preHandler: app.requireAuth("development:write") }, async (request, reply) => {
    const actor = session(request);
    const { id: developmentId } = IdParams.parse(request.params);
    const { imageAssetId, imageUrl, ...fields } = AmenityInput.parse(request.body);
    await findDevelopment(app, actor.organizationId, developmentId);
    const imagePath = (await resolveImage(app, actor.organizationId, { imageAssetId, imageUrl })) ?? null;
    const row = await app.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(amenities)
        .values({ ...fields, imagePath, organizationId: actor.organizationId, developmentId })
        .returning();
      await audit(tx, actor, "amenity.create", "amenity", created!.id, { developmentId });
      return created!;
    });
    return reply.status(201).send(amenityToContract(app.config, row));
  });

  app.patch("/amenities/:id", { preHandler: app.requireAuth("development:write") }, async (request) => {
    const actor = session(request);
    const { id } = IdParams.parse(request.params);
    const { imageAssetId, imageUrl, ...fields } = AmenityPatch.parse(request.body);
    const current = await findAmenity(app.db, actor.organizationId, id);
    const imagePath = await resolveImage(app, actor.organizationId, { imageAssetId, imageUrl });
    const set = { ...fields, ...(imagePath ? { imagePath } : {}) };
    const row = await app.db.transaction(async (tx) => {
      const [updated] =
        Object.keys(set).length > 0
          ? await tx
              .update(amenities)
              .set(set)
              .where(and(eq(amenities.id, id), eq(amenities.organizationId, actor.organizationId)))
              .returning()
          : [current];
      await audit(tx, actor, "amenity.update", "amenity", id, { fields: changedKeys(set) });
      return updated!;
    });
    return amenityToContract(app.config, row);
  });

  app.delete("/amenities/:id", { preHandler: app.requireAuth("development:write") }, async (request, reply) => {
    const actor = session(request);
    const { id } = IdParams.parse(request.params);
    const current = await findAmenity(app.db, actor.organizationId, id);
    await app.db.transaction(async (tx) => {
      await tx.delete(amenities).where(and(eq(amenities.id, id), eq(amenities.organizationId, actor.organizationId)));
      await audit(tx, actor, "amenity.delete", "amenity", id, { developmentId: current.developmentId });
    });
    return reply.status(204).send();
  });
}
