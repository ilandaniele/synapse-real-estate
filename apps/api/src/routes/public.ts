import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { DevelopmentManifest, LeadInput, OrganizationPortfolio, UnitDevelopments, VisitEventInput } from "@synapse/contracts";
import { developments, leads, organizations, publications, recordVisit, units } from "@synapse/db";
import { isPubliclyVisible } from "@synapse/domain";
import { hashIp } from "../lib/auth";
import { badRequest, notFound } from "../lib/errors";
import { enqueueWebhookEvent } from "../lib/webhooks";
import { SlugParams, UnitSlugParams } from "../lib/params";
import { organizationToContract } from "../lib/mappers";
import { organizationColumns } from "./admin/organization";

export interface PublicRouteOptions {
  leadRateLimit: number;
  visitRateLimit: number;
}

export default async function publicRoutes(app: FastifyInstance, opts: PublicRouteOptions) {
  app.get("/developments/:slug/manifest", async (request, reply) => {
    const { slug } = SlugParams.parse(request.params);
    const [row] = await app.db
      .select({ id: publications.id, version: publications.version, snapshot: publications.snapshot })
      .from(publications)
      .innerJoin(developments, eq(developments.id, publications.developmentId))
      .where(eq(developments.slug, slug))
      .orderBy(desc(publications.version))
      .limit(1);
    if (!row) throw notFound("Published development");

    const etag = `"${row.id}"`;
    reply.header("ETag", etag);
    reply.header("Cache-Control", "public, max-age=30, stale-while-revalidate=300");
    if (request.headers["if-none-match"] === etag) return reply.status(304).send();
    return DevelopmentManifest.parse(row.snapshot);
  });

  app.get("/organizations/:slug", async (request, reply) => {
    const { slug } = SlugParams.parse(request.params);
    const rows = await app.db
      .selectDistinctOn([developments.name, developments.id], {
        organization: organizationColumns,
        development: sql<unknown>`${publications.snapshot}->'development'`,
        totalUnits: sql<number>`coalesce(jsonb_array_length(${publications.snapshot}->'units'), 0)::int`,
        availableUnits: sql<number>`(select count(*) from jsonb_array_elements(${publications.snapshot}->'units') u where u->>'status' = 'AVAILABLE')::int`,
        priceFrom: sql<string | null>`(select min((u->>'price')::numeric)::text from jsonb_array_elements(${publications.snapshot}->'units') u where (u->>'priceVisible')::boolean and u->>'price' is not null)`,
        bedroomsMin: sql<number | null>`(select min((u->>'bedrooms')::int) from jsonb_array_elements(${publications.snapshot}->'units') u)`,
        bedroomsMax: sql<number | null>`(select max((u->>'bedrooms')::int) from jsonb_array_elements(${publications.snapshot}->'units') u)`,
      })
      .from(organizations)
      .leftJoin(developments, eq(developments.organizationId, organizations.id))
      .leftJoin(publications, eq(publications.developmentId, developments.id))
      .where(eq(organizations.slug, slug))
      .orderBy(asc(developments.name), asc(developments.id), desc(publications.version));
    if (rows.length === 0) throw notFound("Organization");

    reply.header("Cache-Control", "public, max-age=30, stale-while-revalidate=300");
    return OrganizationPortfolio.parse({
      organization: organizationToContract(app.config, rows[0]!.organization),
      developments: rows.filter((row) => row.development !== null).map(({ organization: _, ...rest }) => rest),
    });
  });

  app.get("/organizations/:slug/units/:unitSlug", async (request, reply) => {
    const { slug, unitSlug } = UnitSlugParams.parse(request.params);
    const rows = await app.db
      .selectDistinctOn([developments.id], {
        slug: developments.slug,
        listsUnit: sql<boolean>`${publications.snapshot}->'units' @> ${JSON.stringify([{ slug: unitSlug }])}::jsonb`,
      })
      .from(developments)
      .innerJoin(organizations, eq(organizations.id, developments.organizationId))
      .innerJoin(publications, eq(publications.developmentId, developments.id))
      .where(eq(organizations.slug, slug))
      .orderBy(asc(developments.id), desc(publications.version));

    reply.header("Cache-Control", "public, max-age=30, stale-while-revalidate=300");
    return UnitDevelopments.parse({ developments: rows.filter((row) => row.listsUnit).map((row) => row.slug) });
  });

  app.post(
    "/leads",
    { config: { rateLimit: { max: opts.leadRateLimit, timeWindow: "1 minute" } } },
    async (request, reply) => {
      // Honeypot is checked before validation so bots get no signal: silently accept, store nothing.
      const raw = request.body as { website?: unknown } | null;
      if (raw && typeof raw === "object" && typeof raw.website === "string" && raw.website.length > 0) {
        return reply.status(202).send({ accepted: true });
      }
      const input = LeadInput.parse(request.body);

      const [development] = await app.db
        .select({ id: developments.id, organizationId: developments.organizationId })
        .from(developments)
        .where(eq(developments.slug, input.developmentSlug));
      if (!development) throw notFound("Development");

      let unitCode: string | null = null;
      if (input.unitId) {
        const [unit] = await app.db
          .select({ status: units.status, code: units.code })
          .from(units)
          .where(and(eq(units.id, input.unitId), eq(units.developmentId, development.id)));
        if (!unit || !isPubliclyVisible(unit.status)) throw badRequest("Unknown unit for this development");
        unitCode = unit.code;
      }

      const id = randomUUID();
      const lead = {
        id,
        organizationId: development.organizationId,
        developmentId: development.id,
        unitId: input.unitId ?? null,
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone || null,
        message: input.message || null,
        kind: input.kind ?? "CONTACT",
        valuation: input.valuation ?? null,
        source: "showroom",
        ipHash: hashIp(request.ip, app.config.sessionSecret),
        userAgent: (request.headers["user-agent"] ?? "").slice(0, 255) || null,
        consentAt: new Date(),
      };
      await app.db.transaction(async (tx) => {
        await tx.insert(leads).values(lead);
        await enqueueWebhookEvent(tx, development.organizationId, "lead.created", {
          leadId: id,
          development: { id: development.id, slug: input.developmentSlug },
          unit: input.unitId ? { id: input.unitId, code: unitCode } : null,
          name: lead.name,
          email: lead.email,
          phone: lead.phone,
          message: lead.message,
          kind: lead.kind,
          valuation: lead.valuation,
          createdAt: lead.consentAt.toISOString(),
        });
      });
      return reply.status(201).send({ id });
    },
  );

  app.post(
    "/visits",
    { config: { rateLimit: { max: opts.visitRateLimit, timeWindow: "1 minute" } } },
    async (request, reply) => {
      await recordVisit(app.db, VisitEventInput.parse(request.body));
      return reply.status(204).send();
    },
  );
}
