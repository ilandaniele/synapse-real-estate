import { STATUS_META, floorAvailability, type FloorSummary, type PlacedUnit } from "@synapse/domain";
import { balconyView } from "./balcony";
import type { CameraGoal, Vec3 } from "./helpers";

export const TOWER_FLOOR_HEIGHT = 3.07;
export const TOWER_WIDTH = 17.675;
export const TOWER_DEPTH = 9.675;
export const FLOOR_EYE_HEIGHT = 1.6;
/** Ground floor, typical floor and roof exported by tools/tour-360/exportar_torre.py, each with its base at y = 0. */
export const TOWER_MODEL_URL = "/models/torre.glb";

export interface TowerFloor extends FloorSummary {
  centerY: number;
  color: string;
}

function floorColor({ total, available }: FloorSummary): string {
  if (available > 0) return STATUS_META.AVAILABLE.color;
  return total > 0 ? STATUS_META.SOLD.color : STATUS_META.NOT_AVAILABLE.color;
}

/** Top floor first, like the floor list; `baseY` is the ground height under the tower. */
export function towerFloors(units: readonly PlacedUnit[], building: { id: string; floors: number }, baseY: number): TowerFloor[] {
  return floorAvailability(units, building).map((floor) => ({
    ...floor,
    centerY: baseY + TOWER_FLOOR_HEIGHT * (floor.level + 0.5),
    color: floorColor(floor),
  }));
}

/** First-person view from a floor of the tower standing at `base`, looking away from the development along `outward`. */
export function towerFloorView(base: Vec3, level: number, outward: Vec3): CameraGoal {
  const [x, y, z] = base;
  const [halfX, halfZ] = [TOWER_WIDTH / 2, TOWER_DEPTH / 2];
  const ground = y + TOWER_FLOOR_HEIGHT * level;
  const box = { min: [x - halfX, ground, z - halfZ] as Vec3, max: [x + halfX, ground + TOWER_FLOOR_HEIGHT, z + halfZ] as Vec3 };
  return balconyView(box, ground, outward, FLOOR_EYE_HEIGHT);
}
