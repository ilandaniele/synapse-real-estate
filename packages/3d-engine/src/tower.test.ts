import { describe, expect, it } from "vitest";
import { STATUS_META } from "@synapse/domain";
import { TOWER_FLOOR_HEIGHT, towerFloors } from "./tower";

const building = { id: "b1", floors: 3 };
const unit = (floorLevel: number, status: "AVAILABLE" | "SOLD") => ({ buildingId: "b1", floorLevel, status });

describe("towerFloors", () => {
  it("stacks the floors from the ground up, centred on their own height", () => {
    const floors = towerFloors([], building, 2);
    expect(floors.map((f) => f.level)).toEqual([2, 1, 0]);
    expect(floors.find((f) => f.level === 0)!.centerY).toBe(2 + TOWER_FLOOR_HEIGHT / 2);
    expect(floors.find((f) => f.level === 2)!.centerY).toBe(2 + TOWER_FLOOR_HEIGHT * 2.5);
  });

  it("colours a floor by whether anything on it is still for sale", () => {
    const floors = towerFloors([unit(0, "SOLD"), unit(0, "AVAILABLE"), unit(1, "SOLD")], building, 0);
    const color = (level: number) => floors.find((f) => f.level === level)!.color;
    expect(color(0)).toBe(STATUS_META.AVAILABLE.color);
    expect(color(1)).toBe(STATUS_META.SOLD.color);
    expect(color(2)).toBe(STATUS_META.NOT_AVAILABLE.color);
  });
});
