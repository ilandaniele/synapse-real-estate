import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { DEVELOPMENT_SLUG, SITE_URL } from "@/lib/config";
import { getManifest, getPortfolio } from "@/lib/server-data";
import { isSynapseHost, synapseUrl } from "@/lib/synapse-site";

export const dynamic = "force-dynamic";

const PUBLIC_PATHS = ["/", "/proyectos", "/masterplan", "/areas", "/unidades", "/galeria", "/ubicacion", "/obra", "/contacto", "/cotizar", "/privacidad"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isSynapseHost((await headers()).get("host"))) return [{ url: synapseUrl(SITE_URL) }];
  const [portfolio, manifest] = await Promise.all([getPortfolio(), getManifest(DEVELOPMENT_SLUG)]);
  const projects = portfolio?.developments.map(({ development }) => `/proyectos/${development.slug}`) ?? [];
  const units = manifest?.units.map((unit) => `/unidades/${unit.slug}`) ?? [];
  return [...PUBLIC_PATHS, ...projects, ...units].map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` }));
}
