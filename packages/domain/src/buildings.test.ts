import { describe, expect, it } from "vitest";
import { floorAvailability, floorLabel, floorLevelError } from "./buildings";

const tower = { id: "b1", floors: 3 };

describe("floorAvailability", () => {
  it("lists every floor from the top down with total and for-sale units", () => {
    const units = [
      { buildingId: "b1", floorLevel: 0, status: "AVAILABLE" as const },
      { buildingId: "b1", floorLevel: 0, status: "SOLD" as const },
      { buildingId: "b1", floorLevel: 2, status: "PRESALE" as const },
      { buildingId: "b2", floorLevel: 1, status: "AVAILABLE" as const },
      { buildingId: null, floorLevel: null, status: "AVAILABLE" as const },
    ];
    expect(floorAvailability(units, tower)).toEqual([
      { level: 2, total: 1, available: 1 },
      { level: 1, total: 0, available: 0 },
      { level: 0, total: 2, available: 1 },
    ]);
  });

  it("ignores units without a floor", () => {
    expect(floorAvailability([{ buildingId: "b1", floorLevel: null, status: "AVAILABLE" }], { id: "b1", floors: 1 })).toEqual([{ level: 0, total: 0, available: 0 }]);
  });
});

describe("floorLevelError", () => {
  it("accepts a floor inside the building or no floor at all", () => {
    expect(floorLevelError(2, tower)).toBeNull();
    expect(floorLevelError(null, tower)).toBeNull();
    expect(floorLevelError(null, null)).toBeNull();
  });

  it("rejects a floor beyond the building or without a building", () => {
    expect(floorLevelError(3, tower)).toMatch(/floor/i);
    expect(floorLevelError(0, null)).toMatch(/building/i);
  });
});

describe("floorLabel", () => {
  it("names the ground floor and numbered floors in both locales", () => {
    expect(floorLabel(0, "es")).toBe("Planta baja");
    expect(floorLabel(3, "es")).toBe("Piso 3");
    expect(floorLabel(0, "en")).toBe("Ground floor");
    expect(floorLabel(3, "en")).toBe("Floor 3");
  });
});
