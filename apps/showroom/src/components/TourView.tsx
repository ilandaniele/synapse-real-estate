"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Expand, Footprints, Map as MapIcon, Orbit, Palette, Shrink } from "lucide-react";
import type { DevelopmentManifest, Scene } from "@synapse/contracts";
import { EmptyState } from "@synapse/ui";
import { FloorPlanMap, hasColors, maskUrls, PanoramaViewer, SceneStrip, useTour, type PanoView, type PartColors } from "@synapse/tour-engine";
import { useI18n } from "@/i18n/I18nProvider";
import { keepDevelopmentInUrl, replaceSearchParam } from "@/lib/active-development";
import { trackVisit } from "@/lib/analytics";
import { sceneVariants, scenesForUnit, withVariant } from "@/lib/manifest";
import { useShowroomStore } from "@/lib/store";
import { ManifestGate, PageLoading } from "./ManifestGate";
import { useUnitDevelopmentFallback } from "@/lib/unit-lookup";
import { Modal } from "./Modal";
import { TourMaterialsPanel, usePaintedScene } from "./TourMaterials";

const VillaWalk = dynamic(() => import("@synapse/3d-engine").then((m) => m.VillaWalk), { ssr: false });

const GLASS_BTN =
  "pointer-events-auto inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/25 bg-brand/70 px-3.5 sm:px-4 text-sm font-medium text-white backdrop-blur transition-colors hover:bg-brand/90";

interface PlayerProps {
  unitName: string;
  unitCode: string;
  scenes: Scene[];
  variants: Scene[];
  initialSceneSlug: string | undefined;
  plan: DevelopmentManifest["floorPlans"][number] | null;
  embedded?: boolean;
}

interface MaterialChoice {
  baseId: string;
  variantId: string | null;
}

function MaterialToggle({ options, activeId, onPick }: { options: Scene[]; activeId: string | null | undefined; onPick: (variantId: string | null) => void }) {
  const { t } = useI18n();
  const choices = [{ id: null, label: t.tour.original }, ...options.map((v) => ({ id: v.id, label: v.variantLabel ?? v.name }))];
  return (
    <div role="group" aria-label={t.tour.materials} data-testid="tour-variants" className="pointer-events-auto flex flex-wrap justify-center rounded-3xl border border-white/25 bg-brand/70 p-1 backdrop-blur">
      {choices.map((choice) => (
        <button
          key={choice.id ?? "original"}
          type="button"
          aria-pressed={choice.id === activeId}
          data-testid={`tour-variant-${choice.id ?? "original"}`}
          onClick={() => onPick(choice.id)}
          className={`min-h-9 rounded-full px-3 text-sm font-medium transition-colors ${choice.id === activeId ? "bg-accent text-brand" : "text-white hover:bg-white/10"}`}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}

export function TourPlayer({ unitName, unitCode, scenes, variants, initialSceneSlug, plan, embedded = false }: PlayerProps) {
  const router = useRouter();
  const selectUnit = useShowroomStore((s) => s.selectUnit);
  const { current, goTo } = useTour(scenes, initialSceneSlug);
  const { locale, t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const lastView = useRef<{ sceneId: string; view: PanoView } | null>(null);
  const [colors, setColors] = useState<PartColors>({});
  const [colorsOpen, setColorsOpen] = useState(false);
  const closeColors = useCallback(() => setColorsOpen(false), []);
  const masks = current ? maskUrls(current.panoramaUrl) : null;
  const room = usePaintedScene(current ?? null, masks, colors, colorsOpen || hasColors(colors));
  const [material, setMaterial] = useState<MaterialChoice | null>(null);
  const [materialScene, setMaterialScene] = useState(current?.id);
  if (materialScene !== current?.id) {
    setMaterialScene(current?.id);
    setMaterial(null);
  }
  const [planOpen, setPlanOpen] = useState(false);
  const [walking, setWalking] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  /** iOS Safari has no element fullscreen: fall back to a viewport-filling layout. */
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);

  // Keep the unit selected so "back" lands on the masterplan with it highlighted.
  useEffect(() => {
    selectUnit(unitCode);
  }, [unitCode, selectUnit]);

  // `?scene=<slug>` deep link follows the current room (replace: scene hops must not pile up history).
  const currentSlug = current?.slug;
  const currentId = current?.id;
  useEffect(() => {
    if (currentId) trackVisit("SCENE", currentId);
  }, [currentId]);
  useEffect(() => {
    if (currentSlug) replaceSearchParam("scene", currentSlug);
  }, [currentSlug]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (!pseudoFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !planOpen) setPseudoFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pseudoFullscreen, planOpen]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // Denied or unsupported: use the CSS fallback below.
      }
    }
    setPseudoFullscreen(true);
  }, [pseudoFullscreen]);

  const goBack = () => router.push("/masterplan");

  if (!current) {
    return (
      <div className="mx-auto max-w-md py-16">
        <EmptyState title={t.tour.noScenes} />
      </div>
    );
  }

  const isFs = fullscreen || pseudoFullscreen;
  const options = sceneVariants(variants, current.id);
  const choice = material?.baseId === current.id ? material : null;
  const shown = options.find((v) => v.id === choice?.variantId);
  const pickMaterial = (variantId: string | null) => {
    setMaterial({ baseId: current.id, variantId });
    setColors({});
  };
  const pickColors = (next: PartColors) => {
    setMaterial(null);
    setColors(next);
  };

  return (
    <div
      ref={containerRef}
      data-testid="tour-root"
      data-fullscreen={isFs ? "true" : "false"}
      className={`bg-black ${pseudoFullscreen ? "fixed inset-0 z-50" : embedded ? "relative h-[78svh] w-full" : "relative h-[calc(100dvh-4rem)] w-full"} overflow-hidden`}
    >
      {embedded ? null : (
        <h1 className="sr-only">
          {t.common.tour360}: {unitName}
        </h1>
      )}
      {walking && plan?.modelUrl ? (
        <VillaWalk modelUrl={plan.modelUrl} locale={locale} />
      ) : (
        <PanoramaViewer
          className="absolute inset-0 h-full w-full"
          scene={shown ? withVariant(current, shown) : (room.painted ?? current)}
          initialView={lastView.current?.sceneId === current.id ? lastView.current.view : undefined}
          onViewChange={(view) => {
            lastView.current = { sceneId: current.id, view };
          }}
          hotspots={current.hotspots}
          onNavigate={goTo}
          locale={locale}
        />
      )}

      <div className="pointer-events-none absolute inset-0 flex flex-col items-start gap-2 p-3 sm:p-4">
        <div className="flex w-full items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {embedded ? null : (
              <button type="button" onClick={goBack} data-testid="tour-back" className={GLASS_BTN}>
                <ArrowLeft aria-hidden="true" size={16} /> {t.tour.back}
              </button>
            )}
            <div className="pointer-events-auto rounded-full bg-brand/70 px-4 py-2 text-sm text-white backdrop-blur">
              <span className="text-white/70">{unitName} · </span>
              <span className="font-semibold" data-testid="tour-scene-name" aria-live="polite">
                {current.name}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 gap-1.5 sm:gap-2">
            {masks && !walking ? (
              <button
                type="button"
                onClick={() => setColorsOpen((open) => !open)}
                aria-expanded={colorsOpen}
                aria-label={t.tour.changeColors}
                data-testid="tour-colors-button"
                className={GLASS_BTN}
              >
                <Palette aria-hidden="true" size={16} /> <span className="hidden sm:inline">{t.tour.changeColors}</span>
              </button>
            ) : null}
            {plan?.modelUrl ? (
              <button
                type="button"
                onClick={() => setWalking((on) => !on)}
                aria-pressed={walking}
                aria-label={walking ? t.tour.back360 : t.tour.walk}
                data-testid="tour-walk-toggle"
                className={GLASS_BTN}
              >
                {walking ? <Orbit aria-hidden="true" size={16} /> : <Footprints aria-hidden="true" size={16} />}
                <span className="hidden sm:inline">{walking ? t.tour.back360 : t.tour.walk}</span>
              </button>
            ) : null}
            {plan && !walking ? (
              <button
                type="button"
                onClick={() => setPlanOpen(true)}
                aria-haspopup="dialog"
                aria-label={t.tour.plan}
                data-testid="tour-floorplan-button"
                className={GLASS_BTN}
              >
                <MapIcon aria-hidden="true" size={16} /> <span className="hidden sm:inline">{t.tour.plan}</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-pressed={isFs}
              aria-label={isFs ? t.tour.exitFullscreen : t.tour.enterFullscreen}
              data-testid="tour-fullscreen"
              className={GLASS_BTN}
            >
              {isFs ? <Shrink aria-hidden="true" size={16} /> : <Expand aria-hidden="true" size={16} />}
              <span className="hidden sm:inline">{isFs ? t.tour.exitShort : t.tour.enterFullscreen}</span>
            </button>
          </div>
        </div>
        {options.length > 0 && !walking ? (
          <MaterialToggle options={options} activeId={hasColors(colors) ? undefined : (shown?.id ?? null)} onPick={pickMaterial} />
        ) : null}
      </div>

      <div className={`pointer-events-none absolute inset-x-0 bottom-2 flex justify-center sm:bottom-3 ${embedded || isFs ? "px-2" : "pl-2 pr-20"} ${walking ? "hidden" : ""}`}>
        <SceneStrip
          className="pointer-events-auto max-w-full rounded-xl bg-brand/70 backdrop-blur"
          scenes={scenes}
          currentSceneId={current.id}
          onSelect={goTo}
          locale={locale}
        />
      </div>

      {colorsOpen && masks && !walking ? <TourMaterialsPanel room={room} colors={colors} onChange={pickColors} onClose={closeColors} /> : null}

      {planOpen && plan ? (
        <Modal title={t.tour.goToPoint} onClose={() => setPlanOpen(false)} testId="floorplan-modal" className="max-w-3xl">
          <div className="rounded-lg bg-white p-2 text-slate-900">
            <FloorPlanMap
              plan={plan}
              scenes={scenes}
              currentSceneId={current.id}
              onSelect={(id) => {
                goTo(id);
                setPlanOpen(false);
              }}
              locale={locale}
            />
          </div>
          <p className="mt-3 text-sm text-white/70">{t.tour.planHint}</p>
        </Modal>
      ) : null}
    </div>
  );
}

function TourLoader({ manifest, slug }: { manifest: DevelopmentManifest; slug: string }) {
  const unit = manifest.units.find((u) => u.slug === slug);
  // Read once the manifest is in (client only), so the SSR pass never touches `window`.
  const { t } = useI18n();
  const [initialSceneSlug] = useState(() => new URLSearchParams(window.location.search).get("scene") ?? undefined);
  const developmentSlug = manifest.development.slug;
  const locatingUnit = useUnitDevelopmentFallback(slug, unit !== undefined);
  useEffect(() => {
    if (unit) keepDevelopmentInUrl(developmentSlug);
  }, [unit, developmentSlug]);

  if (!unit) {
    if (locatingUnit) return <PageLoading />;
    return (
      <div className="mx-auto max-w-lg py-16">
        <EmptyState
          title={t.common.unitNotFound}
          action={
            <Link href="/unidades" className="inline-flex min-h-11 items-center rounded-md border border-slate-400 px-4 text-sm">
              {t.tour.viewUnits}
            </Link>
          }
        />
      </div>
    );
  }
  const scenes = scenesForUnit(manifest.scenes, unit.id);
  const variants = manifest.scenes.filter((s) => s.unitId === unit.id && s.variantOf);
  if (scenes.length === 0) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <EmptyState
          title={t.tour.noTour(unit.name)}
          description={t.tour.noTourText}
          action={
            <Link href={`/unidades/${unit.slug}`} className="inline-flex min-h-11 items-center rounded-md border border-slate-400 px-4 text-sm">
              {t.common.viewSheet}
            </Link>
          }
        />
      </div>
    );
  }
  const plan = manifest.floorPlans.find((p) => p.unitId === unit.id) ?? null;
  return (
    <TourPlayer
      unitName={unit.name}
      unitCode={unit.code}
      scenes={scenes}
      variants={variants}
      initialSceneSlug={initialSceneSlug}
      plan={plan}
    />
  );
}

export function TourRoute({ slug }: { slug: string }) {
  return <ManifestGate>{(manifest) => <TourLoader manifest={manifest} slug={slug} />}</ManifestGate>;
}
