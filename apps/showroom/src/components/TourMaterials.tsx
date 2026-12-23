"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import type { Scene } from "@synapse/contracts";
import { hasColors, loadMaskedPanorama, MATERIAL_NAMES, SWATCHES, useRepaintedPanorama, visibleParts, type Part, type PartColors } from "@synapse/tour-engine";
import { useI18n } from "@/i18n/I18nProvider";

const TOUCH_WIDTH = 2048;
const DESKTOP_WIDTH = 4096;

const paintWidth = () => (window.matchMedia("(pointer: coarse)").matches ? TOUCH_WIDTH : DESKTOP_WIDTH);

/** The room painted with the buyer's colors. Nothing is downloaded until `active`: the masks weigh a few MB. */
export function usePaintedScene(scene: Scene | null, masks: readonly string[] | null, colors: PartColors, active: boolean) {
  const source = useQuery({
    queryKey: ["masked-panorama", scene?.panoramaUrl],
    queryFn: () => loadMaskedPanorama(scene!.panoramaUrl, masks!, paintWidth()),
    enabled: Boolean(scene && masks && active),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const parts = useMemo(() => (source.data ? visibleParts(source.data.masks) : []), [source.data]);
  const url = useRepaintedPanorama(source.data, colors);
  return { source, parts, url, painted: scene && url ? { ...scene, panoramaUrl: url, previewUrl: null, cubeMap: null } : null };
}

interface PanelProps {
  room: ReturnType<typeof usePaintedScene>;
  colors: PartColors;
  onChange: (colors: PartColors) => void;
  onClose: () => void;
}

const PANEL =
  "pointer-events-auto absolute inset-x-2 bottom-2 z-10 max-h-[calc(100%-5rem)] overflow-y-auto rounded-2xl border border-white/20 bg-brand/90 p-4 text-white backdrop-blur sm:inset-x-auto sm:right-4 sm:bottom-36 sm:max-h-[calc(100%-14rem)] sm:w-88";

export function TourMaterialsPanel({ room, colors, onChange, onClose }: PanelProps) {
  const { locale, t } = useI18n();
  const names = MATERIAL_NAMES[locale];
  const [picked, setPicked] = useState<Part["id"] | null>(null);
  const part = room.parts.find((p) => p.id === picked) ?? room.parts[0];
  const painting = hasColors(colors) && !room.url && !room.source.isError && (room.source.isPending || room.parts.length > 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section aria-label={t.tour.changeColors} data-testid="tour-colors-panel" className={PANEL}>
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t.tour.changeColors}</h2>
        <button type="button" onClick={onClose} aria-label={t.common.close} data-testid="tour-colors-close" className="-m-2 inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10">
          <X aria-hidden="true" size={18} />
        </button>
      </header>
      {room.source.isPending ? <p role="status" className="mt-3 text-sm text-white/80">{t.tour.colorsLoading}</p> : null}
      {room.source.isError ? <p role="alert" className="mt-3 text-sm">{t.tour.colorsError}</p> : null}
      {room.source.isSuccess && !part ? <p className="mt-3 text-sm text-white/80">{t.tour.colorsNone}</p> : null}
      {part ? (
        <>
          <div role="group" aria-label={t.tour.colorsParts} className="mt-3 flex flex-wrap gap-1.5">
            {room.parts.map(({ id }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === part.id}
                data-testid={`tour-part-${id}`}
                onClick={() => setPicked(id)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm transition-colors ${id === part.id ? "border-white bg-white/15 font-semibold" : "border-white/25 hover:bg-white/10"}`}
              >
                {colors[id] ? <span aria-hidden="true" className="size-3 rounded-full border border-white/60" style={{ backgroundColor: colors[id] }} /> : null}
                {names.parts[id]}
              </button>
            ))}
          </div>
          <div role="group" aria-label={names.parts[part.id]} className="mt-4 grid grid-cols-8 justify-items-center gap-1 sm:grid-cols-4 sm:gap-2">
            {SWATCHES.map(({ id, hex }) => (
              <button
                key={id}
                type="button"
                title={names.swatches[id]}
                aria-label={names.swatches[id]}
                aria-pressed={colors[part.id] === hex}
                data-testid={`tour-swatch-${id}`}
                onClick={() => onChange({ ...colors, [part.id]: hex })}
                style={{ backgroundColor: hex }}
                className={`size-9 rounded-full border border-white/40 transition-transform duration-150 ease-out-strong active:scale-95 sm:size-11 ${colors[part.id] === hex ? "ring-2 ring-accent ring-offset-2 ring-offset-brand" : ""}`}
              />
            ))}
          </div>
          <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-3 text-sm">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="color"
                value={colors[part.id] ?? "#888888"}
                onChange={(e) => onChange({ ...colors, [part.id]: e.target.value })}
                className="size-9 cursor-pointer rounded border border-white/40 bg-transparent"
              />
              {t.tour.otherColor}
            </label>
            {hasColors(colors) ? (
              <button type="button" onClick={() => onChange({})} data-testid="tour-colors-reset" className="min-h-11 underline underline-offset-4 hover:text-accent">
                {t.tour.colorsReset}
              </button>
            ) : null}
          </div>
          <p role="status" className="text-xs text-white/75">
            {painting ? t.tour.colorsApplying : t.tour.colorsNote}
          </p>
        </>
      ) : null}
    </section>
  );
}
