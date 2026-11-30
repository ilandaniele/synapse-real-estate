import type { Vec3 } from "./helpers";

const round = (value: number) => Math.round(value * 100) / 100 || 0;

/** World point under the cursor turned into a label position in metres, rounded to centimetres. */
export function markerFromPoint(point: { x: number; y: number; z: number }): Vec3 {
  return [round(point.x), round(point.y), round(point.z)];
}
