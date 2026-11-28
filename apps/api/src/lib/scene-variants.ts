import { and, eq, or } from "drizzle-orm";
import { scenes, type Db } from "@synapse/db";
import { badRequest } from "./errors";

interface VariantOwner {
  id?: string;
  organizationId: string;
  developmentId: string;
}

export type ResolvedVariant = { variantOf: null; variantLabel: null } | { variantOf: string; variantLabel: string; unitId: string | null };

/** A variant hangs from a regular scene of the same development and takes its unit; there are no chains. */
export async function resolveVariant(db: Db, scene: VariantOwner, variantOf: string | null, variantLabel: string | null): Promise<ResolvedVariant> {
  if (!variantOf) return { variantOf: null, variantLabel: null };
  if (!variantLabel) throw badRequest("variantLabel is required for a variant");
  if (variantOf === scene.id) throw badRequest("A scene cannot be a variant of itself");

  const related = await db
    .select({ id: scenes.id, variantOf: scenes.variantOf, unitId: scenes.unitId })
    .from(scenes)
    .where(
      and(
        eq(scenes.organizationId, scene.organizationId),
        eq(scenes.developmentId, scene.developmentId),
        scene.id ? or(eq(scenes.id, variantOf), eq(scenes.variantOf, scene.id)) : eq(scenes.id, variantOf),
      ),
    );
  const base = related.find((row) => row.id === variantOf);
  if (!base) throw badRequest("variantOf does not belong to the same development");
  if (base.variantOf) throw badRequest("variantOf must be a regular scene, not another variant");
  if (scene.id && related.some((row) => row.variantOf === scene.id)) throw badRequest("A scene with variants cannot become a variant");
  return { variantOf, variantLabel, unitId: base.unitId };
}
