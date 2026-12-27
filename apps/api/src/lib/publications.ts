import { and, desc, eq, inArray, max } from "drizzle-orm";
import { ZodError } from "zod";
import { DevelopmentManifest, type Publication } from "@synapse/contracts";
import { developments, organizationMemberships, publications, users, type Db } from "@synapse/db";
import { audit, type Executor } from "./audit";
import type { SessionClaims } from "./auth";
import { conflict, HttpError, isUniqueViolation, notFound } from "./errors";
import { iso } from "./mappers";

export async function nextVersion(db: Db, developmentId: string): Promise<number> {
  const [latest] = await db.select({ version: max(publications.version) }).from(publications).where(eq(publications.developmentId, developmentId));
  return (latest?.version ?? 0) + 1;
}

/** A development's latest publication and the membership of its last human publisher, the actor scripts publish as. */
export async function latestPublication(db: Db, developmentId: string) {
  const [latest] = await db
    .select({ snapshot: publications.snapshot })
    .from(publications)
    .where(eq(publications.developmentId, developmentId))
    .orderBy(desc(publications.version))
    .limit(1);
  const [publisher] = await db
    .select({ userId: organizationMemberships.userId, role: organizationMemberships.role })
    .from(publications)
    .innerJoin(
      organizationMemberships,
      and(eq(organizationMemberships.userId, publications.publishedBy), eq(organizationMemberships.organizationId, publications.organizationId)),
    )
    .where(eq(publications.developmentId, developmentId))
    .orderBy(desc(publications.version))
    .limit(1);
  return latest && publisher && { ...publisher, snapshot: DevelopmentManifest.parse(latest.snapshot) };
}

/**
 * Publishes the latest snapshot again with one unit RESERVED, leaving unpublished admin edits out. Locking the
 * development makes a concurrent publish wait or lose with PUBLISH_CONFLICT, so the reservation is never overwritten.
 */
export async function publishReservedUnit(tx: Executor, developmentId: string, unitId: string): Promise<void> {
  await tx.select({ id: developments.id }).from(developments).where(eq(developments.id, developmentId)).for("update");
  const [latest] = await tx
    .select({ organizationId: publications.organizationId, version: publications.version, snapshot: publications.snapshot })
    .from(publications)
    .where(eq(publications.developmentId, developmentId))
    .orderBy(desc(publications.version))
    .limit(1);
  const publishedUnits = (latest?.snapshot.units ?? []) as { id: string }[];
  if (!latest || !publishedUnits.some((unit) => unit.id === unitId)) return;

  const version = latest.version + 1;
  const publishedAt = new Date();
  const units = publishedUnits.map((unit) => (unit.id === unitId ? { ...unit, status: "RESERVED" } : unit));
  await tx.insert(publications).values({
    organizationId: latest.organizationId,
    developmentId,
    version,
    snapshot: { ...latest.snapshot, version, publishedAt: iso(publishedAt), units },
    publishedBy: null,
    publishedAt,
  });
}

/**
 * A manifest's content without its version stamp and the given keys. Object keys are sorted (jsonb does not keep
 * their order), items with an id are sorted by it, and null values and empty objects are dropped.
 */
export function manifestContent(manifest: DevelopmentManifest, ignoredKeys: string[]): string {
  const { version: _version, publishedAt: _publishedAt, ...content } = manifest;
  return JSON.stringify(content, (key, value) => {
    if (ignoredKeys.includes(key) || value === null) return undefined;
    if (Array.isArray(value)) return [...value].sort(byId);
    if (typeof value !== "object") return value;
    const entries = Object.entries(value);
    return entries.length > 0 ? Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b))) : undefined;
  });
}

function byId(a: unknown, b: unknown): number {
  const id = (item: unknown) => (typeof item === "object" && item !== null && "id" in item ? String(item.id) : "");
  return id(a).localeCompare(id(b));
}

/** Runs a manifest builder, turning contract violations into a 422 the admin can act on. */
export async function validManifest(build: () => DevelopmentManifest | Promise<DevelopmentManifest>): Promise<DevelopmentManifest> {
  try {
    return await build();
  } catch (error) {
    if (error instanceof ZodError) {
      throw new HttpError(422, "MANIFEST_INVALID", "Current data does not produce a valid public manifest", error.issues);
    }
    throw error;
  }
}

/** Loads the given versions of a development's snapshots in one query, keyed by version. */
export async function loadSnapshots(
  db: Db,
  organizationId: string,
  developmentId: string,
  versions: readonly number[],
): Promise<Map<number, DevelopmentManifest>> {
  const rows = await db
    .select({ version: publications.version, snapshot: publications.snapshot })
    .from(publications)
    .where(
      and(
        eq(publications.organizationId, organizationId),
        eq(publications.developmentId, developmentId),
        inArray(publications.version, [...versions]),
      ),
    );
  const byVersion = new Map(rows.map((r) => [r.version, r.snapshot]));
  const missing = versions.find((v) => !byVersion.has(v));
  if (missing !== undefined) throw notFound(`Publication v${missing}`);
  return new Map(
    [...byVersion].map(([version, snapshot]) => {
      const parsed = DevelopmentManifest.safeParse(snapshot);
      if (!parsed.success) throw new HttpError(422, "SNAPSHOT_INCOMPATIBLE", `Publication v${version} no longer matches the manifest contract`);
      return [version, parsed.data];
    }),
  );
}

export interface StoreOptions {
  action: "development.publish" | "development.restore";
  restoredFromVersion: number | null;
}

/** Stores a validated manifest as a new version and audits it in the same transaction. */
export async function storePublication(
  db: Db,
  actor: SessionClaims,
  developmentId: string,
  manifest: DevelopmentManifest,
  { action, restoredFromVersion }: StoreOptions,
): Promise<Publication> {
  const publishedAt = new Date(manifest.publishedAt);
  try {
    const [created] = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(publications)
        .values({
          organizationId: actor.organizationId,
          developmentId,
          version: manifest.version,
          snapshot: manifest as unknown as Record<string, unknown>,
          publishedBy: actor.userId,
          publishedAt,
          restoredFromVersion,
        })
        .returning({ id: publications.id });
      await audit(tx, actor, action, "development", developmentId, {
        version: manifest.version,
        restoredFromVersion,
        units: manifest.units.length,
        scenes: manifest.scenes.length,
      });
      return inserted;
    });
    const [author] = await db.select({ name: users.name }).from(users).where(eq(users.id, actor.userId));
    return {
      id: created!.id,
      developmentId,
      version: manifest.version,
      publishedBy: author?.name ?? actor.userId,
      publishedAt: iso(publishedAt),
      restoredFromVersion,
    };
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict("Another publish happened concurrently; retry", "PUBLISH_CONFLICT");
    throw error;
  }
}
