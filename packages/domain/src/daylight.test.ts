import { describe, expect, it } from "vitest";
import { formatHour, isNightHour, normalizeHour } from "./daylight";

describe("daylight hours", () => {
  it("wraps hours into a single day", () => {
    expect(normalizeHour(25)).toBe(1);
    expect(normalizeHour(-1)).toBe(23);
  });
  it("tells night from day around sunrise and sunset", () => {
    expect(isNightHour(3)).toBe(true);
    expect(isNightHour(12)).toBe(false);
    expect(isNightHour(21)).toBe(true);
  });
  it("formats whole hours", () => {
    expect(formatHour(7)).toBe("07:00");
    expect(formatHour(21)).toBe("21:00");
  });
});
