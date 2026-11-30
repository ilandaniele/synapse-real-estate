import { and, asc, eq, gte, inArray } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { BuildingInput, BuildingPatch } from "@synapse/contracts";
import { buildings, units, type Db } from "@synapse/db";
import { floorLevelError } from "@synapse/domain";
import { audit, changedKeys } from "../../lib/audit";
import { session } from "../../lib/auth";
import { badRequest, conflict, isUniqueViolation, notFound } from "../../lib/errors";
import { buildingToContract } from "../../lib/mappers";
import { IdParams } from "../../lib/params";
import { findDevelopment } from "./developments";

async function findBuilding(db: Db, organizationId: string, id: string) {
  const [row] = await db
    .select()
    .from(buildings)
    .where(and(eq(buildings.id, id), eq(buildings.organizationId, organizationId)));
  if (!row) throw notFound("Building");
  return row;
}

/** Checks that a unit's building belongs to its development and that its floor exists. */
export async function assertUnitPlacement(db: Db, organizationId: string, developmentId: string, buildingId: string | null, floorLevel: number | null) {
  const building = buildingId ? await findBuilding(db, organizationId, buildingId) : null;
  if (building && building.developmentId !== developmentId) throw notFound("Building");
  const error = floorLevelError(floorLevel, building);
  if (error) throw badRequest(error);
}

/** Checks every floor change of a bulk edit against the building each unit already belongs to, in one query. */
export async function assertBulkFloors(
  db: Db,
  organizationId: string,
  rows: readonly { id: string; floorLevel?: number }[],
  unitsById: ReadonlyMap<string, { code: string; buildingId: string | null }>,
) {
  const moves = rows.filter((r) => r.floorLevel !== undefined);
  if (moves.length === 0) return;
  const buildingIds = [...new Set(moves.flatMap((r) => unitsById.get(r.id)!.buildingId ?? []))];
  const found = buildingIds.length
    ? await db
        .select({ id: buildings.id, floors: buildings.floors })
        .from(buildings)
        .where(and(inArray(buildings.id, buildingIds), eq(buildings.organizationId, organizationId)))
    : [];
  const floorsById = new Map(found.map((b) => [b.id, b]));
  for (const row of moves) {
    const unit = unitsById.get(row.id)!;
    const error = floorLevelError(row.floorLevel!, unit.buildingId ? (floorsById.get(unit.buildingId) ?? null) : null);
    if (error) throw badRequest(`${unit.code}: ${error}`);
  }
}

const DUPLICATE_CODE = "Building code is already in use in this development";

export default async function buildingRoutes(app: FastifyInstance) {
  app.get("/developments/:id/buildings", { preHandler: app.requireAuth("development:read") }, async (request) => {
    const { organizationId } = session(request);
    const { id } = IdParams.parse(request.params);
    await findDevelopment(app, organizationId, id);
    const rows = await app.db
      .select()
      .from(buildings)
      .where(and(eq(buildings.developmentId, id), eq(buildings.organizationId, organizationId)))
      .orderBy(asc(buildings.code));
    return rows.map(buildingToContract);
  });

  app.post("/developments/:id/buildings", { preHandler: app.requireAuth("development:write") }, async (request, reply) => {
    const actor = session(request);
    const { id: developmentId } = IdParams.parse(request.params);
    const fields = BuildingInput.parse(request.body);
    await findDevelopment(app, actor.organizationId, developmentId);
    try {
      const row = await app.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(buildings)
          .values({ ...fields, organizationId: actor.organizationId, developmentId })
          .returning();
        await audit(tx, actor, "building.create", "building", created!.id, { developmentId, code: fields.code });
        return created!;
      });
      return reply.status(201).send(buildingToContract(row));
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict(DUPLICATE_CODE);
      throw error;
    }
  });

  app.patch("/buildings/:id", { preHandler: app.requireAuth("development:write") }, async (request) => {
    const actor = session(request);
    const { id } = IdParams.parse(request.params);
    const set = BuildingPatch.parse(request.body);
    const current = await findBuilding(app.db, actor.organizationId, id);
    if (set.floors !== undefined && set.floors < current.floors) {
      const [above] = await app.db
        .select({ id: units.id })
        .from(units)
        .where(and(eq(units.buildingId, id), gte(units.floorLevel, set.floors)))
        .limit(1);
      if (above) throw conflict("Some units are on floors the building would no longer have", "UNITS_ON_REMOVED_FLOORS");
    }
    try {
      const row = await app.db.transaction(async (tx) => {
        const [updated] =
          Object.keys(set).length > 0
            ? await tx
                .update(buildings)
                .set(set)
                .where(and(eq(buildings.id, id), eq(buildings.organizationId, actor.organizationId)))
                .returning()
            : [current];
        await audit(tx, actor, "building.update", "building", id, { fields: changedKeys(set) });
        return updated!;
      });
      return buildingToContract(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict(DUPLICATE_CODE);
      throw error;
    }
  });

  app.delete("/buildings/:id", { preHandler: app.requireAuth("development:write") }, async (request, reply) => {
    const actor = session(request);
    const { id } = IdParams.parse(request.params);
    const current = await findBuilding(app.db, actor.organizationId, id);
    await app.db.transaction(async (tx) => {
      await tx
        .update(units)
        .set({ buildingId: null, floorLevel: null })
        .where(and(eq(units.buildingId, id), eq(units.organizationId, actor.organizationId)));
      await tx.delete(buildings).where(and(eq(buildings.id, id), eq(buildings.organizationId, actor.organizationId)));
      await audit(tx, actor, "building.delete", "building", id, { developmentId: current.developmentId, code: current.code });
    });
    return reply.status(204).send();
  });
}
