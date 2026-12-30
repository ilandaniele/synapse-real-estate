import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { SITE_URL } from "@/lib/config";
import { isSynapseHost, synapseUrl } from "@/lib/synapse-site";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const siteUrl = isSynapseHost((await headers()).get("host")) ? synapseUrl(SITE_URL) : SITE_URL;
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/cuenta", "/reservar/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
