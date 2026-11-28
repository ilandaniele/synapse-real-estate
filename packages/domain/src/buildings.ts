import type { UnitStatus } from "./availability";
import type { Locale } from "./locale";

export interface PlacedUnit {
  buildingId: string | null;
  floorLevel: number | null;
  status: UnitStatus;
}

export interface FloorSummary {
  level: number;
  total: number;
  available: number;
}

const FOR_SALE: readonly UnitStatus[] = ["AVAILABLE", "PRESALE"];

export function floorAvailability(units: readonly PlacedUnit[], building: { id: string; floors: number }): FloorSummary[] {
  const floors = Array.from({ length: building.floors }, (_, i) => ({ level: building.floors - 1 - i, total: 0, available: 0 }));
  for (const unit of units) {
    if (unit.buildingId !== building.id || unit.floorLevel === null) continue;
    const floor = floors[building.floors - 1 - unit.floorLevel];
    if (!floor) continue;
    floor.total += 1;
    if (FOR_SALE.includes(unit.status)) floor.available += 1;
  }
  return floors;
}

/** Null when the floor fits the building; otherwise why it does not. Level 0 is the ground floor. */
export function floorLevelError(floorLevel: number | null, building: { floors: number } | null): string | null {
  if (floorLevel === null) return null;
  if (!building) return "A floor needs a building";
  return floorLevel < building.floors ? null : `The building has floors 0 to ${building.floors - 1}`;
}

export function floorLabel(level: number, locale: Locale): string {
  if (level === 0) return locale === "es" ? "Planta baja" : "Ground floor";
  return locale === "es" ? `Piso ${level}` : `Floor ${level}`;
}
