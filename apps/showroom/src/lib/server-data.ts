import { cache } from "react";
import { headers } from "next/headers";
import { DevelopmentManifest, OrganizationPortfolio, UnitDevelopments, type Unit } from "@synapse/contracts";
import { DEVELOPMENT_SLUG, ORGANIZATION_SLUG, SERVER_API_URL, SHOWROOM_BASE_DOMAIN, manifestUrl, portfolioUrl, unitDevelopmentsUrl } from "./config";
import { organizationFromHost } from "./organization-host";

/** `null` means the API answered that it does not exist; `undefined`, that there is no certain answer, for example while the API restarts. */
export type Lookup<T> = T | null | undefined;

export interface PublishedUnit {
  manifest: DevelopmentManifest;
  unit: Unit;
}

const API_TIMEOUT_MS = 4000;
const NOT_FOUND_STATUSES = [400, 404];

async function read<T>(url: string, schema: { parse: (value: unknown) => T }): Promise<Lookup<T>> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(API_TIMEOUT_MS), cache: "no-store" });
    if (NOT_FOUND_STATUSES.includes(res.status)) return null;
    return res.ok ? schema.parse(await res.json()) : undefined;
  } catch {
    return undefined;
  }
}

async function requestOrganization(): Promise<string> {
  return organizationFromHost((await headers()).get("host") ?? "", SHOWROOM_BASE_DOMAIN, ORGANIZATION_SLUG);
}

export const getPortfolio = cache(async () => read(portfolioUrl(await requestOrganization(), SERVER_API_URL), OrganizationPortfolio));

export const getManifest = cache((slug: string) => read(manifestUrl(encodeURIComponent(slug), SERVER_API_URL), DevelopmentManifest));

/** The project that lists a unit when its link does not name one. The main project wins; several others are a tie nobody can settle. */
async function developmentOfUnit(unitSlug: string): Promise<Lookup<string>> {
  const found = await read(unitDevelopmentsUrl(await requestOrganization(), encodeURIComponent(unitSlug), SERVER_API_URL), UnitDevelopments);
  if (!found) return found;
  const { developments } = found;
  if (developments.length === 0) return null;
  if (developments.includes(DEVELOPMENT_SLUG)) return DEVELOPMENT_SLUG;
  return developments.length === 1 ? developments[0] : undefined;
}

export const getPublishedUnit = cache(async (unitSlug: string, requestedDevelopment?: string): Promise<Lookup<PublishedUnit>> => {
  const development = requestedDevelopment ?? (await developmentOfUnit(unitSlug));
  if (!development) return development as null | undefined;
  const manifest = await getManifest(development);
  if (!manifest) return manifest;
  const unit = manifest.units.find((candidate) => candidate.slug === unitSlug);
  return unit ? { manifest, unit } : null;
});
