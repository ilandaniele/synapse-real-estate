import { describe, expect, it } from "vitest";
import { maskUrls, recolor, visibleParts, type MaskedPanorama } from "./recolor";

const pixels = (...rgb: [number, number, number][]) => new Uint8ClampedArray(rgb.flatMap((p) => [...p, 255]));
const SOFA: [number, number, number] = [255, 0, 0];
const NONE: [number, number, number] = [0, 0, 0];

function panorama(image: [number, number, number][], mask: [number, number, number][]): MaskedPanorama {
  return { image: pixels(...image), masks: [pixels(...mask), pixels(...mask.map(() => NONE))] };
}

describe("recolor", () => {
  it("paints only the chosen part and keeps its shadows", () => {
    const source = panorama([[200, 200, 200], [100, 100, 100], [200, 200, 200]], [SOFA, SOFA, NONE]);
    const result = recolor(source, { sofa: "#2f4f6f" });
    const lit = [...result.slice(0, 3)];
    const shaded = [...result.slice(4, 7)];
    expect(lit[2]!).toBeGreaterThan(lit[0]!);
    expect(Math.abs(lit[2]! - 0x6f)).toBeLessThanOrEqual(2);
    expect(shaded[2]!).toBeLessThan(lit[2]!);
    expect([...result.slice(8, 11)]).toEqual([200, 200, 200]);
  });

  it("leaves the image untouched without colors, and never edits the source", () => {
    const source = panorama([[10, 20, 30]], [SOFA]);
    expect([...recolor(source, {})]).toEqual([10, 20, 30, 255]);
    recolor(source, { sofa: "#ffffff" });
    expect([...source.image]).toEqual([10, 20, 30, 255]);
  });

  it("offers only the parts that appear in the view", () => {
    expect(visibleParts(panorama([[1, 1, 1]], [SOFA]).masks).map((p) => p.id)).toEqual(["sofa"]);
  });

  it("finds the masks of rendered panoramas only", () => {
    expect(maskUrls("https://x.test/media/demo/tour-villa-6-360/panos/calido-dia/living_arcada.jpg")).toEqual([
      "https://x.test/media/demo/tour-villa-6-360/panos/mascaras/living_arcada-1.png",
      "https://x.test/media/demo/tour-villa-6-360/panos/mascaras/living_arcada-2.png",
    ]);
    expect(maskUrls("https://x.test/media/processed/abc/123.jpg")).toBeNull();
  });
});
