import { existsSync } from "node:fs";
import path from "node:path";
import { NodeIO, getBounds, type Document, type Mesh, type Node, type Scene } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { clearNodeTransform, dequantize, meshopt, mergeDocuments, prune, textureCompress, unpartition } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const TEXTURE_SIZE = 2048;
const MESHOPT = "EXT_meshopt_compression";

/** Parts of tools/tour-360/exportar_glb.py shown on the masterplan; Plants stays in the walk only, too dense for eight villas. */
export const VILLA_PARTS = ["Body", "Roof", "Pool", "Garden", "Interior"] as const;
export type VillaPart = (typeof VILLA_PARTS)[number];

/** The Blender villa each unit shows, the same one its 360 tour was rendered from. */
export const UNIT_TOURS: Record<string, string> = {
  V1: "tour-villa-2-360",
  V2: "tour-villa-2-360",
  V3: "tour-villa-6-360",
  V4: "tour-villa-6-360",
  V5: "tour-villa-6-360",
  V6: "tour-villa-6-360",
  V7: "tour-villa-7-360",
  V8: "tour-villa-7-360",
};

export interface BlenderVilla {
  meshes: Partial<Record<VillaPart, Mesh>>;
  /** Highest point of the house, for the label anchor. */
  height: number;
  /** Half width (x) and half depth (z) of the lot. */
  half: [number, number];
}

export function villaModelPath(demoDir: string, tour: string): string {
  return path.join(demoDir, tour, "app", "villa.glb");
}

/** IO that reads and writes the villa GLBs with their webp textures and meshopt geometry. */
export async function villaIO(): Promise<NodeIO> {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
}

function exportedVillas(demoDir: string): [string, string][] {
  return [...new Set(Object.values(UNIT_TOURS))].map((tour) => [tour, villaModelPath(demoDir, tour)] as [string, string]).filter(([, file]) => existsSync(file));
}

/** Meshopt-compresses a Blender GLB in place, once; skips missing files. */
export async function compressBlenderModel(io: NodeIO, file: string): Promise<void> {
  if (!existsSync(file)) return;
  const doc = await io.read(file);
  if (doc.getRoot().listExtensionsUsed().some((ext) => ext.extensionName === MESHOPT)) return;
  await doc.transform(meshopt({ encoder: MeshoptEncoder }));
  await io.write(file, doc);
}

/** Meshopt-compresses each exported villa.glb in place for the walk; the dense vegetation is most of its weight. */
export async function compressVillaModels(demoDir: string): Promise<void> {
  const io = await villaIO();
  for (const [, file] of exportedVillas(demoDir)) await compressBlenderModel(io, file);
}

/** Merges every exported villa.glb found under demoDir into doc once; units share the meshes. */
export async function loadBlenderVillas(doc: Document, demoDir: string): Promise<Map<string, BlenderVilla>> {
  const io = await villaIO();
  const villas = new Map<string, BlenderVilla>();
  for (const [tour, file] of exportedVillas(demoDir)) {
    const source = await io.read(file);
    source.getRoot().listExtensionsUsed().find((ext) => ext.extensionName === MESHOPT)?.dispose();
    await source.transform(dequantize());
    for (const node of source.getRoot().listNodes()) clearNodeTransform(node);
    const copies = mergeDocuments(doc, source);
    const meshes: BlenderVilla["meshes"] = {};
    for (const node of source.getRoot().listNodes()) {
      const name = node.getName() as VillaPart;
      const copy = copies.get(node) as Node;
      if (VILLA_PARTS.includes(name)) meshes[name] = copy.getMesh() ?? undefined;
    }
    for (const scene of source.getRoot().listScenes()) (copies.get(scene) as { dispose(): void }).dispose();
    for (const node of source.getRoot().listNodes()) (copies.get(node) as Node).dispose();
    const { min, max } = getBounds(source.getRoot().listScenes()[0] as Scene);
    villas.set(tour, { meshes, height: max[1], half: [(max[0] - min[0]) / 2, (max[2] - min[2]) / 2] });
  }
  return villas;
}

/** Drops the unused merged parts, then one buffer, lighter atlases and meshopt geometry: the masterplan shows eight villas from afar. */
export async function compactVillas(doc: Document): Promise<void> {
  await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }), unpartition(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [TEXTURE_SIZE, TEXTURE_SIZE] }), meshopt({ encoder: MeshoptEncoder, quantizationVolume: "scene" }));
}
