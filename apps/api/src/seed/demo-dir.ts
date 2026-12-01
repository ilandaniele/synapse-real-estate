import path from "node:path";
import { REPO_ROOT } from "@synapse/db";

/** Where the demo media lives: `SEED_DEMO_DIR`, or the unversioned `<repo>/storage/demo`. */
export const DEMO_DIR = process.env.SEED_DEMO_DIR ? path.resolve(process.env.SEED_DEMO_DIR) : path.join(REPO_ROOT, "storage", "demo");
