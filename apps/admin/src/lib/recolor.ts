/** Parts painted by tools/tour-360/render_mascaras.py: each one is an RGB channel of `<vista>-1.png` or `<vista>-2.png`. */
export const PARTS = [
  { id: "sofa", label: "Sillón", mask: 0, channel: 0 },
  { id: "armchairs", label: "Butacas", mask: 1, channel: 2 },
  { id: "floor", label: "Piso", mask: 0, channel: 1 },
  { id: "walls", label: "Paredes y techo", mask: 0, channel: 2 },
  { id: "wood", label: "Madera de muebles y puertas", mask: 1, channel: 0 },
  { id: "textiles", label: "Alfombras y ropa de cama", mask: 1, channel: 1 },
] as const;
export type Part = (typeof PARTS)[number];
export type PartColors = Partial<Record<Part["id"], string>>;

export interface MaskedPanorama {
  image: Uint8ClampedArray;
  masks: readonly [Uint8ClampedArray, Uint8ClampedArray];
}

const MASK_COUNT = 2;
const MIN_COVERAGE = 0.0005;
const SOLID = 230;
/** The chosen color lands on the well lit pixels of the part; the few above them catch a lamp or the sun and go lighter. */
const REFERENCE_PERCENTILE = 0.9;
const SHOULDER = 0.7;
const BINS = 1024;

const TO_LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const TO_SRGB = Uint8ClampedArray.from({ length: 4097 }, (_, i) => {
  const c = i / 4096;
  return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
});

/** Masks live next to the rendered styles: `panos/<estilo>/living.jpg` → `panos/mascaras/living-1.png`. */
export function maskUrls(panoramaUrl: string): string[] | null {
  const match = /^(.*\/panos\/)[^/]+\/([^/]+)\.jpg$/.exec(panoramaUrl);
  if (!match) return null;
  return Array.from({ length: MASK_COUNT }, (_, i) => `${match[1]}mascaras/${match[2]}-${i + 1}.png`);
}

export function visibleParts(masks: MaskedPanorama["masks"]): Part[] {
  return PARTS.filter(({ mask, channel }) => {
    const data = masks[mask];
    let covered = 0;
    for (let i = channel; i < data.length; i += 4) covered += data[i]!;
    return covered / 255 / (data.length / 4) > MIN_COVERAGE;
  });
}

const luminance = (data: Uint8ClampedArray, i: number) =>
  0.2126 * TO_LINEAR[data[i]!]! + 0.7152 * TO_LINEAR[data[i + 1]!]! + 0.0722 * TO_LINEAR[data[i + 2]!]!;

function referenceLuminance(image: Uint8ClampedArray, mask: Uint8ClampedArray, channel: number): number {
  const histogram = new Uint32Array(BINS);
  let total = 0;
  for (let i = 0; i < image.length; i += 4) {
    if (mask[i + channel]! < SOLID) continue;
    histogram[Math.min(BINS - 1, Math.floor(luminance(image, i) * BINS))]! += 1;
    total += 1;
  }
  let seen = 0;
  for (let bin = 0; bin < BINS; bin++) {
    seen += histogram[bin]!;
    if (total > 0 && seen >= total * REFERENCE_PERCENTILE) return (bin + 1) / BINS;
  }
  return 1;
}

/** Rolls highlights off towards white, so a bright wall keeps its shape instead of burning out. */
const softClip = (value: number) =>
  value <= SHOULDER ? value : SHOULDER + (1 - SHOULDER) * (1 - Math.exp((SHOULDER - value) / (1 - SHOULDER)));

const linearColor = (hex: string) => [1, 3, 5].map((at) => TO_LINEAR[Number.parseInt(hex.slice(at, at + 2), 16)]!);

/** Repaints the chosen parts keeping the light, shadows and grain of the render. */
export function recolor({ image, masks }: MaskedPanorama, colors: PartColors): Uint8ClampedArray<ArrayBuffer> {
  const result = new Uint8ClampedArray(image);
  for (const { id, mask, channel } of PARTS) {
    const hex = colors[id];
    if (!hex) continue;
    const weights = masks[mask];
    const reference = referenceLuminance(image, weights, channel);
    const color = linearColor(hex);
    for (let i = 0; i < image.length; i += 4) {
      const weight = weights[i + channel]! / 255;
      if (weight === 0) continue;
      const shade = luminance(image, i) / reference;
      for (let c = 0; c < 3; c++) {
        const painted = softClip(color[c]! * shade);
        const mixed = TO_LINEAR[result[i + c]!]! * (1 - weight) + painted * weight;
        result[i + c] = TO_SRGB[Math.round(mixed * 4096)]!;
      }
    }
  }
  return result;
}
