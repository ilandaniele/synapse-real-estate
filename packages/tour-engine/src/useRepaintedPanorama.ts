"use client";

import { useEffect, useState } from "react";
import { recoloredJpeg, type MaskedPanorama } from "./masked-panorama";
import type { PartColors } from "./recolor";

const REPAINT_DELAY_MS = 250;

export const hasColors = (colors: PartColors) => Object.values(colors).some(Boolean);

/** Object URL of `source` painted with `colors`; null without colors and until the first paint of that source. */
export function useRepaintedPanorama(source: MaskedPanorama | undefined, colors: PartColors): string | null {
  const [painted, setPainted] = useState<{ source: MaskedPanorama; url: string } | null>(null);

  useEffect(() => {
    if (!source || !hasColors(colors)) {
      setPainted(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const url = URL.createObjectURL(await recoloredJpeg(source, colors));
      if (cancelled) URL.revokeObjectURL(url);
      else setPainted({ source, url });
    }, REPAINT_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source, colors]);
  useEffect(() => () => void (painted && URL.revokeObjectURL(painted.url)), [painted]);

  return painted && painted.source === source ? painted.url : null;
}
