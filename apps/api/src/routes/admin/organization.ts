import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { OrganizationBrandingPatch, type Organization } from "@synapse/contracts";
import { organizations } from "@synapse/db";
import { audit, changedKeys } from "../../lib/audit";
import { session } from "../../lib/auth";
import { notFound } from "../../lib/errors";

export const organizationColumns = {
  name: organizations.name,
  slug: organizations.slug,
  tagline: organizations.tagline,
  brandColor: organizations.brandColor,
};

export default async function organizationRoutes(app: FastifyInstance) {
  app.get("/organization", { preHandler: app.requireAuth("development:read") }, async (request): Promise<Organization> => {
    const { organizationId } = session(request);
    const [row] = await app.db.select(organizationColumns).from(organizations).where(eq(organizations.id, organizationId));
    if (!row) throw notFound("Organization");
    return row;
  });

  app.patch("/organization", { preHandler: app.requireAuth("organization:manage") }, async (request): Promise<Organization> => {
    const actor = session(request);
    const input = OrganizationBrandingPatch.parse(request.body);
    return app.db.transaction(async (tx) => {
      const [row] = await tx
        .update(organizations)
        .set(input)
        .where(eq(organizations.id, actor.organizationId))
        .returning(organizationColumns);
      if (!row) throw notFound("Organization");
      await audit(tx, actor, "organization.update", "organization", actor.organizationId, { fields: changedKeys(input) });
      return row;
    });
  });
}
