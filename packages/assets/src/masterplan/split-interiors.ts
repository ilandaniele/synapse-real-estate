import type { Document } from "@gltf-transform/core";
import { cloneDocument, prune } from "@gltf-transform/functions";

/** Served next to the masterplan; the viewer finds it through the scene extras (`interiorsFile`). */
export const INTERIORS_FILE = "masterplan-interiors.glb";

const INTERIOR = /_Interior$/;

/**
 * Moves the ground-floor interiors, half of the masterplan's weight, out of `doc` and into the returned document,
 * which keeps the villa nodes so the viewer can attach each interior where it belongs.
 */
export async function splitInteriors(doc: Document): Promise<Document> {
  const interiors = cloneDocument(doc);
  for (const node of interiors.getRoot().listNodes()) if (!INTERIOR.test(node.getName())) node.setMesh(null);
  await interiors.transform(prune());

  for (const node of doc.getRoot().listNodes()) if (INTERIOR.test(node.getName())) node.dispose();
  await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }));
  doc.getRoot().listScenes()[0]?.setExtras({ interiorsFile: INTERIORS_FILE });
  return interiors;
}
