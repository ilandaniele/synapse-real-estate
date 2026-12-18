import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { OrganizationBrandingPatch, type Organization } from "@synapse/contracts";
import { organizations } from "@synapse/db";
import { audit, changedKeys } from "../../lib/audit";
import { session } from "../../lib/auth";
import { notFound } from "../../lib/errors";
import { resolveImage } from "../../lib/images";
import { organizationToContract } from "../../lib/mappers";

export const organizationColumns = {
  name: organizations.name,
  slug: organizations.slug,
  tagline: organizations.tagline,
  about: organizations.about,
  brandColor: organizations.brandColor,
  accentColor: organizations.accentColor,
  headingFont: organizations.headingFont,
  bodyFont: organizations.bodyFont,
  whatsappNumber: organizations.whatsappNumber,
  logoPath: organizations.logoPath,
};

export default async function organizationRoutes(app: FastifyInstance) {
  app.get("/organization", { preHandler: app.requireAuth("development:read") }, async (request): Promise<Organization> => {
    const { organizationId } = session(request);
    const [row] = await app.db.select(organizationColumns).from(organizations).where(eq(organizations.id, organizationId));
    if (!row) throw notFound("Organization");
    return organizationToContract(app.config, row);
  });

  app.patch("/organization", { preHandler: app.requireAuth("organization:manage") }, async (request): Promise<Organization> => {
    const actor = session(request);
    const { logoAssetId, ...input } = OrganizationBrandingPatch.parse(request.body);
    const logoPath = logoAssetId ? await resolveImage(app, actor.organizationId, { imageAssetId: logoAssetId }) : logoAssetId;
    return app.db.transaction(async (tx) => {
      const [row] = await tx
        .update(organizations)
        .set({ ...input, logoPath })
        .where(eq(organizations.id, actor.organizationId))
        .returning(organizationColumns);
      if (!row) throw notFound("Organization");
      await audit(tx, actor, "organization.update", "organization", actor.organizationId, { fields: changedKeys({ ...input, logoAssetId }) });
      return organizationToContract(app.config, row);
    });
  });
}
