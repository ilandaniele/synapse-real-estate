import { resolveUnitId, type NamedNode } from "@synapse/domain";

/** Pure helpers (no three.js imports) so they can be unit-tested in a node environment. */

export type Vec3 = readonly [number, number, number];

export interface BoxLike {
  min: Vec3;
  max: Vec3;
}

/** Structural subset of `THREE.Object3D` used for picking. */
export interface ObjectLike {
  name: string;
  parent: ObjectLike | null;
}

export const FADED_OPACITY = 0.35;
export const CLICK_DRAG_THRESHOLD_PX = 5;
/** Scene nodes that never block picking (clicks go through to the villa behind them). */
export const PICK_IGNORED_NODES: readonly string[] = ["Trees"];

export type CameraPreset = "overview" | "top" | "low";

/** Adapts an Object3D-like to the domain `NamedNode` and resolves the owning unit. */
export function resolveUnitFromObject(object: ObjectLike | null, index: ReadonlyMap<string, string>): string | null {
  return resolveUnitId(object as NamedNode | null, index);
}

const hasAncestorNamed = (object: ObjectLike, names: readonly string[]): boolean => {
  for (let node: ObjectLike | null = object; node; node = node.parent) {
    if (names.includes(node.name)) return true;
  }
  return false;
};

/**
 * Walks the ray intersections nearest-first and returns the first unit hit. Ignored nodes
 * (trees) are skipped; any other non-unit surface (terrain, road) occludes the villas behind it.
 */
export function pickUnitFromHits(
  hits: ReadonlyArray<{ object: ObjectLike }>,
  index: ReadonlyMap<string, string>,
  ignored: readonly string[] = PICK_IGNORED_NODES,
): string | null {
  for (const hit of hits) {
    if (hasAncestorNamed(hit.object, ignored)) continue;
    return resolveUnitFromObject(hit.object, index);
  }
  return null;
}

/** True when the pointer travelled further than `threshold` px between down and up (orbit drag). */
export function isDragGesture(deltaPx: number, threshold = CLICK_DRAG_THRESHOLD_PX): boolean {
  return deltaPx > threshold;
}

/** 1 for matching units, `FADED_OPACITY` for units rejected by the filter. */
export function filterOpacity(unitId: string, filterMatch?: (unitId: string) => boolean): number {
  if (!filterMatch) return 1;
  return filterMatch(unitId) ? 1 : FADED_OPACITY;
}

export interface UnitVisualInput {
  selected: boolean;
  hovered: boolean;
  /** Result of `filterOpacity`. */
  filterOpacity: number;
}

export interface UnitVisual {
  /** Status-colored glow on the ground plate. */
  plotGlow: number;
  /** Faint warm lift on the building itself; kept low so it keeps its materials. */
  buildingGlow: number;
  opacity: number;
}

/** Visual state of a villa: the plot carries the highlight, the building only lifts slightly; a selected villa is never faded. */
export function computeUnitVisual(input: UnitVisualInput): UnitVisual {
  return {
    plotGlow: input.selected ? 0.3 : input.hovered ? 0.15 : 0,
    buildingGlow: input.selected ? 0.06 : input.hovered ? 0.03 : 0,
    opacity: input.selected ? 1 : input.filterOpacity,
  };
}

export const boxCenter = (box: BoxLike): Vec3 => [
  (box.min[0] + box.max[0]) / 2,
  (box.min[1] + box.max[1]) / 2,
  (box.min[2] + box.max[2]) / 2,
];

export const boxSize = (box: BoxLike): Vec3 => [
  box.max[0] - box.min[0],
  box.max[1] - box.min[1],
  box.max[2] - box.min[2],
];

/** Smallest box containing every box, or `null` when there are none. */
export function unionBox(boxes: Iterable<BoxLike>): BoxLike | null {
  let union: BoxLike | null = null;
  for (const { min, max } of boxes) {
    union = union
      ? {
          min: [Math.min(union.min[0], min[0]), Math.min(union.min[1], min[1]), Math.min(union.min[2], min[2])],
          max: [Math.max(union.max[0], max[0]), Math.max(union.max[1], max[1]), Math.max(union.max[2], max[2])],
        }
      : { min, max };
  }
  return union;
}

/**
 * Box the overview frames. Portrait screens are too narrow for the whole terrain, so they frame
 * only the villas and let the surrounding landscape spill off the sides.
 */
export function overviewBox(overall: BoxLike, villas: BoxLike | null, aspect: number): BoxLike {
  return aspect < 1 && villas ? villas : overall;
}

/** Fallback label anchor: top center of the bounding box, lifted slightly. */
export function defaultLabelPosition(box: BoxLike, lift = 1.5): Vec3 {
  const c = boxCenter(box);
  return [c[0], box.max[1] + lift, c[2]];
}

/** Unit vector from the orbit target towards the camera. */
export function presetDirection(preset: CameraPreset): Vec3 {
  const [polarDeg, azimuthDeg] = preset === "top" ? [14, 25] : preset === "low" ? [78, 35] : [55, 35];
  const polar = (polarDeg * Math.PI) / 180;
  const azimuth = (azimuthDeg * Math.PI) / 180;
  return [Math.sin(polar) * Math.sin(azimuth), Math.cos(polar), Math.sin(polar) * Math.cos(azimuth)];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  return len === 0 ? [0, 1, 0] : [v[0] / len, v[1] / len, v[2] / len];
}

/** Distance at which a bounding sphere around `size` fits both the vertical and the horizontal field of view. */
export function framingDistance(size: Vec3, fovDeg: number, padding = 1.15, aspect = 1): number {
  const radius = Math.hypot(size[0], size[1], size[2]) / 2;
  const verticalHalf = (fovDeg * Math.PI) / 360;
  const horizontalHalf = Math.atan(Math.tan(verticalHalf) * aspect);
  return (radius / Math.sin(Math.min(verticalHalf, horizontalHalf))) * padding;
}

/** Closest camera along `direction` that keeps every corner of the box in view, with equal margins on opposite sides. */
export function fitCorners(box: BoxLike, direction: Vec3, fovDeg: number, aspect = 1): { target: Vec3; distance: number } {
  const towards = normalizeVec3(direction);
  const right = normalizeVec3([towards[2], 0, -towards[0]]);
  const up = cross(towards, right);
  const center = boxCenter(box);
  const half = boxSize(box).map((side) => side / 2);
  const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z): Vec3 => [x * half[0]!, y * half[1]!, z * half[2]!])));
  const tanVertical = Math.tan((fovDeg * Math.PI) / 360);

  const fitAxis = (axis: Vec3, tan: number) => {
    const far = Math.max(...corners.map((corner) => dot(corner, axis) + tan * dot(corner, towards)));
    const near = Math.max(...corners.map((corner) => tan * dot(corner, towards) - dot(corner, axis)));
    return { shift: (far - near) / 2, distance: (far + near) / (2 * tan) };
  };
  const horizontal = fitAxis(right, tanVertical * aspect);
  const vertical = fitAxis(up, tanVertical);
  const along = (i: 0 | 1 | 2) => center[i] + right[i] * horizontal.shift + up[i] * vertical.shift;
  return { target: [along(0), along(1), along(2)], distance: Math.max(horizontal.distance, vertical.distance) };
}

/** Pixels of the canvas covered by floating panels. */
export interface ViewInsets {
  left: number;
  top: number;
  bottom: number;
}

export interface ViewInsetsInput {
  /** Whole development in view, as opposed to one unit. */
  overview: boolean;
  height: number;
  sidePanelWidth: number;
  bottomPanelHeight: number;
}

/** Pixels kept free above the framed box for the labels and controls that float over it. */
const LABEL_HEADROOM = 96;
/** On short screens the headroom gives way so the selected unit keeps at least this height. */
const MIN_FREE_HEIGHT = 120;

export function viewInsets({ overview, height, sidePanelWidth, bottomPanelHeight }: ViewInsetsInput): ViewInsets {
  if (overview) return { left: sidePanelWidth, top: LABEL_HEADROOM, bottom: 0 };
  if (bottomPanelHeight === 0) return { left: 0, top: 0, bottom: 0 };
  const spare = height - bottomPanelHeight - MIN_FREE_HEIGHT;
  return { left: 0, top: Math.min(LABEL_HEADROOM, Math.max(0, spare)), bottom: bottomPanelHeight };
}

export interface CameraGoal {
  target: Vec3;
  position: Vec3;
  distance: number;
}

export interface CameraGoalInput {
  box: BoxLike;
  fovDeg: number;
  /** Direction from target to camera; normalized internally. */
  direction: Vec3;
  padding?: number;
  minDistance?: number;
  /** Viewport width / height. */
  aspect?: number;
  /** Fits the corners of the box instead of its bounding sphere, which leaves a flat box small on screen. */
  tight?: boolean;
}

/** Camera target and position that frame `box` along `direction`. */
export function computeCameraGoal({ box, fovDeg, direction, padding = 1.15, minDistance = 0, aspect, tight = false }: CameraGoalInput): CameraGoal {
  const { target, distance: fitted } = tight
    ? fitCorners(box, direction, fovDeg, aspect)
    : { target: boxCenter(box), distance: framingDistance(boxSize(box), fovDeg, 1, aspect) };
  const distance = Math.max(fitted * padding, minDistance);
  const d = normalizeVec3(direction);
  return {
    target,
    distance,
    position: [target[0] + d[0] * distance, target[1] + d[1] * distance, target[2] + d[2] * distance],
  };
}
