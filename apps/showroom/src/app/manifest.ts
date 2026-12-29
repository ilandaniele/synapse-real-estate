import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { MESSAGES } from "@/i18n/messages";
import { getLocale } from "@/i18n/server";
import { getPortfolio } from "@/lib/server-data";
import { SYNAPSE_NAME, isSynapseHost } from "@/lib/synapse-site";

async function siteName(): Promise<string> {
  if (isSynapseHost((await headers()).get("host"))) return SYNAPSE_NAME;
  const [locale, portfolio] = await Promise.all([getLocale(), getPortfolio()]);
  return portfolio?.organization.name ?? MESSAGES[locale].meta.title;
}

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  return {
    name: await siteName(),
    start_url: "/",
    display: "standalone",
    background_color: "#0b1220",
    theme_color: "#0b1220",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
