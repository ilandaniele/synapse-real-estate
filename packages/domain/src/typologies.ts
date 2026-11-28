import { isForSale, type UnitStatus } from "./availability";
import { toMinorUnits } from "./money";

export interface TypedUnit {
  unitType: string;
  status: UnitStatus;
  price: string | null;
  interiorArea: number;
  bedrooms: number;
}

export interface TypologySummary {
  unitType: string;
  total: number;
  available: number;
  minArea: number;
  maxArea: number;
  minBedrooms: number;
  maxBedrooms: number;
  /** Lowest price among priced units for sale; null when there is none. */
  fromPrice: string | null;
}

function cheaper(current: string | null, candidate: string | null): string | null {
  if (candidate === null) return current;
  if (current === null) return candidate;
  return toMinorUnits(candidate) < toMinorUnits(current) ? candidate : current;
}

export function summarizeTypologies(units: readonly TypedUnit[]): TypologySummary[] {
  const byType = new Map<string, TypologySummary>();
  for (const unit of units) {
    const forSale = isForSale(unit.status);
    const summary = byType.get(unit.unitType);
    if (!summary) {
      byType.set(unit.unitType, {
        unitType: unit.unitType,
        total: 1,
        available: forSale ? 1 : 0,
        minArea: unit.interiorArea,
        maxArea: unit.interiorArea,
        minBedrooms: unit.bedrooms,
        maxBedrooms: unit.bedrooms,
        fromPrice: forSale ? unit.price : null,
      });
      continue;
    }
    summary.total += 1;
    if (forSale) summary.available += 1;
    summary.minArea = Math.min(summary.minArea, unit.interiorArea);
    summary.maxArea = Math.max(summary.maxArea, unit.interiorArea);
    summary.minBedrooms = Math.min(summary.minBedrooms, unit.bedrooms);
    summary.maxBedrooms = Math.max(summary.maxBedrooms, unit.bedrooms);
    if (forSale) summary.fromPrice = cheaper(summary.fromPrice, unit.price);
  }
  return [...byType.values()].sort((a, b) => a.unitType.localeCompare(b.unitType));
}
