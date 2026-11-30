import { describe, expect, it } from "vitest";
import { markerFromPoint } from "./marker-pick";

describe("markerFromPoint", () => {
  it("rounds a picked surface point to centimetres", () => {
    expect(markerFromPoint({ x: 12.3456, y: 0.004, z: -30.999 })).toEqual([12.35, 0, -31]);
  });

  it("never returns negative zero", () => {
    expect(Object.is(markerFromPoint({ x: -0.001, y: 0, z: 0 })[0], 0)).toBe(true);
  });
});
