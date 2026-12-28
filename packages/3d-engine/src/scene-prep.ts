import { Box3, Color, DoubleSide, Mesh, MeshStandardMaterial, Plane, Vector3, type Material, type Object3D, type Side } from "three";
import type { Unit } from "@synapse/contracts";
import { STATUS_META } from "@synapse/domain";
import type { BoxLike, UnitVisual, Vec3 } from "./helpers";

export interface UnitNode {
  unitId: string;
  meshes: Mesh[];
  /** Ground plates (`Villa_0N_Plot`) that get tinted with the commercial status color. */
  plots: Mesh[];
  /** Walls, roofs and interior that the roofless view clips. */
  cut: Mesh[];
  /** Ground-floor furniture and partitions, hidden until the villa is cut (in unlisted villas, always). */
  interior: Mesh[];
  /** World height of the villa ground, where the cut plane is measured from. */
  ground: number;
  box: BoxLike;
  /** Walls, roof and interior only: the house without its plot, garden or pool. */
  building: BoxLike;
}

export interface PreparedModel {
  /** Deep clone of the cached GLTF scene with per-mesh cloned materials. */
  root: Object3D;
  units: Map<string, UnitNode>;
  bounds: BoxLike;
  /** Pristine material values, used to restore after highlight/fade. */
  base: Map<Material, MaterialBase>;
  /** Glazing and lamps that light up at night, with their pristine emissive values. */
  lit: LitMaterial[];
  dispose(): void;
}

interface LitMaterial {
  material: MeshStandardMaterial;
  emissive: Color;
  emissiveIntensity: number;
}

interface MaterialBase {
  emissive: Color;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  side: Side;
}

const PLOT_PATTERN = /_Plot$/i;
const CUT_PATTERN = /_(Body|Roof|Interior)$/i;
const INTERIOR_PATTERN = /_Interior$/i;
const TREES_PATTERN = /^Trees/i;
const ignoreRay = () => {};
/** Height of the roofless cut above the villa ground, in meters. */
export const CUT_HEIGHT = 2.4;
const NO_CAST = /^(Terrain|Road)/i;
/** GLTFLoader names a multi-primitive node's meshes `<node>_<n>`, so a part is matched by the mesh or its parent node. */
const isPart = (mesh: Mesh, pattern: RegExp) => pattern.test(mesh.name) || pattern.test(mesh.parent?.name ?? "");
const LIT_MATERIAL = /^(Glass|Lamp)/i;
const INTERIOR_LIGHT = new Color("#ffc27a");
const INTERIOR_LIGHT_INTENSITY = 1.4;

const toBox = (box: Box3): BoxLike => ({
  min: [box.min.x, box.min.y, box.min.z] as Vec3,
  max: [box.max.x, box.max.y, box.max.z] as Vec3,
});

export const materialsOf = (mesh: Mesh): Material[] => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]);

/** Gives the mesh its own materials, never shared with the loader cache or between villas, and registers their pristine values. */
function adoptMesh(mesh: Mesh, { base, lit }: Pick<PreparedModel, "base" | "lit">): void {
  mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m: Material) => m.clone()) : mesh.material.clone();
  mesh.castShadow = !NO_CAST.test(mesh.name);
  mesh.receiveShadow = true;
  const interior = isPart(mesh, INTERIOR_PATTERN);
  if (interior) mesh.visible = false;
  if (interior || isPart(mesh, TREES_PATTERN)) mesh.raycast = ignoreRay;
  for (const material of materialsOf(mesh)) {
    if (material instanceof MeshStandardMaterial) {
      base.set(material, {
        emissive: material.emissive.clone(),
        emissiveIntensity: material.emissiveIntensity,
        opacity: material.opacity,
        transparent: material.transparent,
        depthWrite: material.depthWrite,
        side: material.side,
      });
      if (LIT_MATERIAL.test(material.name)) lit.push({ material, emissive: material.emissive.clone(), emissiveIntensity: material.emissiveIntensity });
    } else {
      base.set(material, { emissive: new Color(0), emissiveIntensity: 0, opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite, side: material.side });
    }
  }
}

/**
 * Clones the cached GLTF scene so that materials are never shared with the cache (or between villas),
 * indexes the meshes owned by each unit and measures bounding boxes.
 */
export function prepareModel(source: Object3D, units: readonly Unit[]): PreparedModel {
  const root = source.clone(true);
  const base = new Map<Material, MaterialBase>();
  const lit: LitMaterial[] = [];

  root.traverse((child) => {
    if (child instanceof Mesh) adoptMesh(child, { base, lit });
  });

  root.updateMatrixWorld(true);

  const nodes = new Map<string, UnitNode>();
  for (const unit of units) {
    const meshes: Mesh[] = [];
    const box = new Box3();
    let ground: number | null = null;
    for (const name of unit.meshNames) {
      const group = root.getObjectByName(name);
      if (!group) continue;
      ground ??= group.getWorldPosition(new Vector3()).y;
      box.expandByObject(group);
      group.traverse((c) => {
        if (c instanceof Mesh) meshes.push(c);
      });
    }
    if (meshes.length === 0 || box.isEmpty()) continue;
    const interior = meshes.filter((m) => isPart(m, INTERIOR_PATTERN));
    const cut = meshes.filter((m) => isPart(m, CUT_PATTERN));
    const building = cut.reduce((acc, mesh) => acc.expandByObject(mesh), new Box3());
    nodes.set(unit.id, {
      unitId: unit.id,
      meshes,
      plots: meshes.filter((m) => PLOT_PATTERN.test(m.name)),
      cut,
      interior,
      ground: ground ?? 0,
      box: toBox(box),
      building: toBox(building.isEmpty() ? box : building),
    });
  }

  return {
    root,
    units: nodes,
    bounds: toBox(new Box3().setFromObject(root)),
    base,
    lit,
    dispose() {
      for (const material of base.keys()) material.dispose();
    },
  };
}

/** Puts the interiors of a separate file (`Villa_0N` groups with their `_Interior` part) into the villas already on the masterplan. */
export function attachInteriors(model: PreparedModel, source: Object3D): void {
  for (const villa of [...source.clone(true).children]) {
    const target = model.root.getObjectByName(villa.name);
    if (!target) continue;
    const attached: Mesh[] = [];
    for (const part of [...villa.children]) {
      if (!INTERIOR_PATTERN.test(part.name) || target.getObjectByName(part.name)) continue;
      target.add(part);
      part.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        adoptMesh(child, model);
        attached.push(child);
      });
    }
    const node = [...model.units.values()].find(({ meshes }) => meshes.some((mesh) => isInside(mesh, target)));
    for (const list of node ? [node.meshes, node.cut, node.interior] : []) list.push(...attached);
  }
}

function isInside(object: Object3D, ancestor: Object3D): boolean {
  for (let current: Object3D | null = object; current; current = current.parent) if (current === ancestor) return true;
  return false;
}

const BUILDING_GLOW = new Color("#fff1d6");

/** Applies status tint + highlight/fade to one villa. Mutates only the villa's own cloned materials. */
export function applyUnitVisual(node: UnitNode, status: Unit["status"], visual: UnitVisual, base: Map<Material, MaterialBase>): void {
  const statusColor = new Color(STATUS_META[status].color);
  for (const mesh of node.meshes) {
    const isPlot = node.plots.includes(mesh);
    for (const material of materialsOf(mesh)) {
      const original = base.get(material);
      if (!original) continue;
      const fade = visual.opacity < 1;
      material.opacity = original.opacity * visual.opacity;
      const transparent = original.transparent || fade;
      if (material.transparent !== transparent) material.needsUpdate = true;
      material.transparent = transparent;
      material.depthWrite = fade ? false : original.depthWrite;
      if (!(material instanceof MeshStandardMaterial)) continue;
      if (isPlot) material.color.copy(statusColor);
      const glow = isPlot ? visual.plotGlow : visual.buildingGlow;
      if (glow > 0) {
        material.emissive.copy(isPlot ? statusColor : BUILDING_GLOW);
        material.emissiveIntensity = glow;
      } else {
        material.emissive.copy(original.emissive);
        material.emissiveIntensity = original.emissiveIntensity;
      }
    }
  }
}

/** Lights windows and lamps for the given glow (0–1); updates the restore values so highlights keep the glow. */
export function setInteriorGlow(model: PreparedModel, glow: number): void {
  for (const { material, emissive, emissiveIntensity } of model.lit) {
    const pristine = model.base.get(material);
    material.emissive.copy(emissive).lerp(INTERIOR_LIGHT, glow);
    material.emissiveIntensity = glow > 0 ? Math.max(emissiveIntensity, INTERIOR_LIGHT_INTENSITY * glow) : emissiveIntensity;
    if (pristine) {
      pristine.emissive.copy(material.emissive);
      pristine.emissiveIntensity = material.emissiveIntensity;
    }
  }
}

/** Roofless view: clips the given villa above its ground floor and reveals its interior; null restores every villa. */
export function setCutaway(model: PreparedModel, unitId: string | null): void {
  for (const node of model.units.values()) {
    const active = node.unitId === unitId;
    const planes = active ? [new Plane(new Vector3(0, -1, 0), node.ground + CUT_HEIGHT)] : [];
    for (const mesh of node.interior) mesh.visible = active;
    for (const mesh of node.cut) {
      for (const material of materialsOf(mesh)) {
        if ((material.clippingPlanes?.length ?? 0) === planes.length) continue;
        material.clippingPlanes = planes;
        material.side = active ? DoubleSide : (model.base.get(material)?.side ?? material.side);
        material.needsUpdate = true;
      }
    }
  }
}
