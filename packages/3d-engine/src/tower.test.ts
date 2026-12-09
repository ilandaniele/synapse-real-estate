import { describe, expect, it } from "vitest";
import { STATUS_META } from "@synapse/domain";
import { FLOOR_EYE_HEIGHT, TOWER_DEPTH, TOWER_FLOOR_HEIGHT, TOWER_WIDTH, towerFloorView, towerFloors } from "./tower";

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

describe("towerFloorView", () => {
  it("stands at eye height on the chosen floor, just outside the facade that faces away from the development", () => {
    const view = towerFloorView([40, 2, 0], 3, [1, 0, 0]);
    expect(view.position[1]).toBeCloseTo(2 + TOWER_FLOOR_HEIGHT * 3 + FLOOR_EYE_HEIGHT);
    expect(view.position[0]).toBeGreaterThan(40 + TOWER_WIDTH / 2);
    expect(view.position[2]).toBeCloseTo(0);
    expect(view.target[0]).toBeGreaterThan(view.position[0]);
    expect(view.target[1]).toBe(view.position[1]);
  });

  it("clears the shallower long facade when looking across the depth of the building", () => {
    const view = towerFloorView([0, 0, 0], 1, [0, 0, 1]);
    expect(view.position[2]).toBeGreaterThan(TOWER_DEPTH / 2);
    expect(view.position[2]).toBeLessThan(TOWER_WIDTH / 2);
  });

  it("climbs one floor height per level", () => {
    const low = towerFloorView([0, 0, 0], 0, [0, 0, 1]);
    const high = towerFloorView([0, 0, 0], 5, [0, 0, 1]);
    expect(high.position[1] - low.position[1]).toBeCloseTo(TOWER_FLOOR_HEIGHT * 5);
  });
});
