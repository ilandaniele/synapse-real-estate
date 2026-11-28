import { describe, expect, it } from "vitest";
import { summarizeTypologies } from "./typologies";

const unit = (unitType: string, status: "AVAILABLE" | "SOLD" | "PRESALE", price: string | null, interiorArea: number, bedrooms: number) => ({ unitType, status, price, interiorArea, bedrooms });

describe("summarizeTypologies", () => {
  it("groups by typology with for-sale count, area and bedroom ranges and the lowest for-sale price", () => {
    const units = [
      unit("Tipo B", "AVAILABLE", "900000", 240, 4),
      unit("Tipo A", "SOLD", "500000", 180, 3),
      unit("Tipo A", "AVAILABLE", "650000", 190, 3),
      unit("Tipo A", "PRESALE", "620000", 185, 2),
      unit("Tipo B", "AVAILABLE", null, 230, 4),
    ];
    expect(summarizeTypologies(units)).toEqual([
      { unitType: "Tipo A", total: 3, available: 2, minArea: 180, maxArea: 190, minBedrooms: 2, maxBedrooms: 3, fromPrice: "620000" },
      { unitType: "Tipo B", total: 2, available: 2, minArea: 230, maxArea: 240, minBedrooms: 4, maxBedrooms: 4, fromPrice: "900000" },
    ]);
  });

  it("has no starting price when nothing priced is for sale", () => {
    expect(summarizeTypologies([unit("Tipo A", "SOLD", "500000", 100, 1)])[0]?.fromPrice).toBeNull();
  });
});
