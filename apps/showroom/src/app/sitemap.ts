import type { MetadataRoute } from "next";
import type { DevelopmentManifest } from "@synapse/contracts";
import { SERVER_MANIFEST_URL, SITE_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

const PUBLIC_PATHS = ["/", "/masterplan", "/areas", "/unidades", "/galeria", "/ubicacion", "/obra", "/contacto", "/cotizar", "/privacidad"];

async function unitPaths(): Promise<string[]> {
  try {
    const res = await fetch(SERVER_MANIFEST_URL, { signal: AbortSignal.timeout(20000), cache: "no-store" });
    if (!res.ok) return [];
    const manifest = (await res.json()) as DevelopmentManifest;
    return manifest.units.map((unit) => `/unidades/${unit.slug}`);
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = [...PUBLIC_PATHS, ...(await unitPaths())];
  return paths.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` }));
}
