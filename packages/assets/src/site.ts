import { Document } from "@gltf-transform/core";
import { mulberry32 } from "./raytracer/math";
import { villaIO } from "./masterplan/blender-villas";
import { createPalette } from "./masterplan/materials";
import { add, block, mergeParts, type Parts } from "./masterplan/parts";
import { plant, type PlantKind } from "./masterplan/plants";
import { partsSceneNode } from "./glb";

const LOT = 72;
const PLAZA_W = 32;
const PLAZA_D = 24;
const ROAD_Z = 30;
const TREES: PlantKind[] = ["olive", "broadleaf", "cypress", "pine"];

function inOpenArea(x: number, z: number): boolean {
  const onPlaza = Math.abs(x) < PLAZA_W / 2 + 3 && Math.abs(z) < PLAZA_D / 2 + 3;
  const onPath = Math.abs(x) < 4 && z > 0;
  return onPlaza || onPath || z > ROAD_Z - 8;
}

function siteParts(): Parts {
  const parts: Parts = {};
  add(parts, "Lawn", block(0, -0.6, 0, LOT, 0.6, LOT));
  add(parts, "Terrain_Soil", block(0, -3, 0, LOT, 2.4, LOT));
  add(parts, "Paving_Stone", block(0, 0, 0, PLAZA_W, 0.05, PLAZA_D));
  add(parts, "Paving_Stone", block(0, 0, (PLAZA_D / 2 + ROAD_Z - 4.5) / 2, 4, 0.05, ROAD_Z - 4.5 - PLAZA_D / 2));
  add(parts, "Road_Curb", block(0, 0, ROAD_Z - 4.5, LOT, 0.15, 1));
  add(parts, "Road_Asphalt", block(0, 0, ROAD_Z, LOT, 0.04, 10));

  const rand = mulberry32(7);
  let placed = 0;
  for (let guard = 0; placed < 34 && guard < 4000; guard++) {
    const x = (rand() * 2 - 1) * (LOT / 2 - 3);
    const z = (rand() * 2 - 1) * (LOT / 2 - 3);
    if (inOpenArea(x, z)) continue;
    const kind = placed % 3 === 2 ? "bush" : (TREES[placed % TREES.length] ?? "olive");
    mergeParts(parts, plant(kind, x, 0, z, 0.7 + rand() * 0.5, 0.8 + rand() * 0.4, placed * 11));
    placed++;
  }
  return parts;
}

/** A level lot with a paved plaza at the origin, for a development that only has a tower. */
export async function buildSiteGlb(): Promise<Uint8Array> {
  const doc = new Document();
  doc.createBuffer("site");
  doc.getRoot().getAsset().generator = "Synapse demo generator";
  doc.createScene("Site").addChild(partsSceneNode(doc, createPalette(doc), "Site", siteParts()));
  return (await villaIO()).writeBinary(doc);
}
