import type { NextConfig } from "next";
import path from "node:path";
import { securityHeaders } from "../../config/security-headers.mjs";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Every visitor gets the title and share tags in the <head>, so no link-preview robot misses them.
  htmlLimitedBots: /.*/,
  transpilePackages: [
    "@synapse/tour-engine",
    "@synapse/3d-engine",
    "@synapse/ui",
    "@synapse/domain",
    "@synapse/contracts",
  ],
  headers: async () => securityHeaders(["https://tiles.openfreemap.org"], {
      googleSignIn: true,
      googleMaps: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY),
    }),
  turbopack: {
    root: path.resolve(import.meta.dirname, "../.."),
  },
};

export default nextConfig;
