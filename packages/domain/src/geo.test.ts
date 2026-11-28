import { describe, expect, it } from "vitest";
import { directionsUrl, straightLineKm } from "./geo";

describe("straightLineKm", () => {
  it("is zero for the same point", () => {
    expect(straightLineKm({ lat: 36.5, lng: -4.9 }, { lat: 36.5, lng: -4.9 })).toBe(0);
  });

  it("measures one degree of latitude as about 111 km", () => {
    expect(straightLineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.19, 1);
  });
});

describe("directionsUrl", () => {
  it("builds an OpenStreetMap directions link from origin to destination", () => {
    expect(directionsUrl({ lat: 36.5, lng: -4.9 }, { lat: 36.51, lng: -4.88 })).toBe(
      "https://www.openstreetmap.org/directions?route=36.5%2C-4.9%3B36.51%2C-4.88",
    );
  });
});
