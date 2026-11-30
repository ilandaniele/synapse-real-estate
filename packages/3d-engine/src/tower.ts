import { STATUS_META, floorAvailability, type FloorSummary, type PlacedUnit } from "@synapse/domain";

export const TOWER_FLOOR_HEIGHT = 3.2;
export const TOWER_FOOTPRINT = 14;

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
