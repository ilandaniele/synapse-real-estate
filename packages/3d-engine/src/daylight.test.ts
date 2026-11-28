import { describe, expect, it } from "vitest";
import { SUNRISE_HOUR, SUNSET_HOUR } from "@synapse/domain";
import { daylightAt, mixHex, sunElevation } from "./daylight";

const NOON = (SUNRISE_HOUR + SUNSET_HOUR) / 2;

describe("sunElevation", () => {
  it("peaks at solar noon and is below the horizon at night", () => {
    expect(sunElevation(NOON)).toBeCloseTo(1);
    expect(sunElevation(SUNRISE_HOUR)).toBeCloseTo(0);
    expect(sunElevation(2)).toBeLessThan(0);
  });
});

describe("mixHex", () => {
  it("interpolates between two colors", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixHex("#102030", "#ffffff", 0)).toBe("#102030");
  });
});

describe("daylightAt", () => {
  it("lights the scene with a high sun and dark windows at noon", () => {
    const light = daylightAt(NOON);
    expect(light.isNight).toBe(false);
    expect(light.sunDirection[1]).toBeGreaterThan(0.8);
    expect(light.interiorGlow).toBe(0);
    expect(light.hemisphereIntensity).toBeCloseTo(0.55);
  });
  it("moves the sun from east in the morning to west in the evening", () => {
    expect(daylightAt(8).sunDirection[0]).toBeGreaterThan(0);
    expect(daylightAt(18).sunDirection[0]).toBeLessThan(0);
  });
  it("dims the scene and turns interior lights on at night", () => {
    const night = daylightAt(2);
    const noon = daylightAt(NOON);
    expect(night.isNight).toBe(true);
    expect(night.interiorGlow).toBe(1);
    expect(night.sunIntensity).toBeLessThan(noon.sunIntensity);
    expect(night.environmentIntensity).toBeLessThan(noon.environmentIntensity);
    expect(night.sky[0]).not.toBe(noon.sky[0]);
  });
  it("brings interior lights up gradually at dusk", () => {
    expect(daylightAt(19).interiorGlow).toBeGreaterThan(0);
    expect(daylightAt(19).interiorGlow).toBeLessThan(daylightAt(21).interiorGlow);
  });
});
