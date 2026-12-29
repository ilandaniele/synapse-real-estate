import { rmSync } from "node:fs";
import { build } from "esbuild";

/** Packages that load their own files from disk, so they stay in node_modules. The service must list them as dependencies. */
const LOADED_FROM_DISK = ["sharp", "@electric-sql/pglite", "web-ifc", "@fastify/swagger", "@fastify/swagger-ui"];

/** Bundled CommonJS packages still call `require` for Node's own modules. */
const REQUIRE_SHIM = 'import { createRequire as nodeCreateRequire } from "node:module"; const require = nodeCreateRequire(import.meta.url);';

const [entry] = process.argv.slice(2);
if (!entry) throw new Error("Usage: node build-node-service.mjs <entry.ts>, from the service folder");

rmSync("dist", { recursive: true, force: true });
await build({
  entryPoints: [entry],
  outdir: "dist",
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "node",
  target: "node22",
  sourcemap: true,
  external: LOADED_FROM_DISK,
  banner: { js: REQUIRE_SHIM },
  logLevel: "warning",
});
