import { HOURS_IN_DAY, SUNRISE_HOUR, SUNSET_HOUR, isNightHour, normalizeHour } from "@synapse/domain";
import { normalizeVec3, type Vec3 } from "./helpers";

export type SkyGradient = readonly [string, string, string];

export interface Daylight {
  isNight: boolean;
  sunDirection: Vec3;
  sunIntensity: number;
  sunColor: string;
  hemisphereIntensity: number;
  environmentIntensity: number;
  /** 0 = interiors dark, 1 = every window lit. */
  interiorGlow: number;
  sky: SkyGradient;
}

const DAY_LENGTH = SUNSET_HOUR - SUNRISE_HOUR;
const NIGHT_LENGTH = HOURS_IN_DAY - DAY_LENGTH;
const MOON_DIRECTION: Vec3 = normalizeVec3([-0.4, 0.8, -0.3]);
const MOON_COLOR = "#9fb4ff";
const NOON_SUN = "#fff4e0";
const GOLDEN_SUN = "#ffb36b";
const DAY_SKY: SkyGradient = ["#9ecbf5", "#cfe6fa", "#f1ede1"];
const GOLDEN_SKY: SkyGradient = ["#f2a96e", "#f7d2a6", "#f1e2c9"];
const NIGHT_SKY: SkyGradient = ["#0b1530", "#1c2a4a", "#2e3446"];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Sine of the sun's height over the horizon: 1 at solar noon, 0 at sunrise/sunset, negative at night. */
export function sunElevation(hour: number): number {
  const h = normalizeHour(hour);
  if (h >= SUNRISE_HOUR && h <= SUNSET_HOUR) return Math.sin((Math.PI * (h - SUNRISE_HOUR)) / DAY_LENGTH);
  const sinceSunset = normalizeHour(h - SUNSET_HOUR);
  return -Math.sin((Math.PI * sinceSunset) / NIGHT_LENGTH);
}

export function mixHex(from: string, to: string, t: number): string {
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const a = channels(from);
  const b = channels(to);
  return `#${a.map((v, i) => Math.round(v + (b[i]! - v) * clamp01(t)).toString(16).padStart(2, "0")).join("")}`;
}

const mixSky = (from: SkyGradient, to: SkyGradient, t: number): SkyGradient => [mixHex(from[0], to[0], t), mixHex(from[1], to[1], t), mixHex(from[2], to[2], t)];

/** Lighting for a given hour: sun path east → west, golden hours, moonlight and lit interiors at night. */
export function daylightAt(hour: number): Daylight {
  const elevation = sunElevation(hour);
  const isNight = isNightHour(hour);
  const day = clamp01((elevation + 0.08) / 0.38);
  const warmth = 1 - clamp01(elevation / 0.45);
  const azimuth = Math.PI * clamp01((normalizeHour(hour) - SUNRISE_HOUR) / DAY_LENGTH);
  const sunDirection = isNight ? MOON_DIRECTION : normalizeVec3([Math.cos(azimuth), elevation * 1.6 + 0.05, 0.5 + 0.3 * Math.sin(azimuth)]);
  const daySky = mixSky(DAY_SKY, GOLDEN_SKY, warmth);
  return {
    isNight,
    sunDirection,
    sunIntensity: isNight ? 0.35 : 0.3 + 1.9 * day,
    sunColor: isNight ? MOON_COLOR : mixHex(NOON_SUN, GOLDEN_SUN, warmth),
    hemisphereIntensity: 0.12 + 0.43 * day,
    environmentIntensity: 0.15 + 0.85 * day,
    interiorGlow: 1 - clamp01((elevation + 0.02) / 0.2),
    sky: mixSky(NIGHT_SKY, daySky, day),
  };
}
