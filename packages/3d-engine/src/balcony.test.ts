import { describe, expect, it } from "vitest";
import { BALCONY_EYE_HEIGHT, balconyView } from "./balcony";

const building = { min: [-5, 0, -4], max: [5, 6, 4] } as const;

describe("balconyView", () => {
  it("places the eye just outside the facade that faces away from the development, at upper-floor height", () => {
    const view = balconyView(building, 0, [10, 0, 0]);
    expect(view.position[0]).toBeGreaterThan(5);
    expect(view.position[0]).toBeLessThan(6.5);
    expect(view.position[1]).toBe(BALCONY_EYE_HEIGHT);
    expect(view.position[2]).toBeCloseTo(0);
    expect(view.target[0]).toBeGreaterThan(view.position[0]);
    expect(view.target[1]).toBe(view.position[1]);
  });

  it("measures the height from the villa ground and ignores the vertical part of the direction", () => {
    const view = balconyView({ min: [-5, 3, -4], max: [5, 9, 4] }, 3, [0, 50, -2]);
    expect(view.position[1]).toBe(3 + BALCONY_EYE_HEIGHT);
    expect(view.position[2]).toBeLessThan(-4);
    expect(view.target[2]).toBeLessThan(view.position[2]);
  });

  it("falls back to looking south when the villa sits at the center of the development", () => {
    const view = balconyView(building, 0, [0, 0, 0]);
    expect(view.position[2]).toBeGreaterThan(4);
  });
});
