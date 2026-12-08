"use client";

import type { DevelopmentManifest } from "@synapse/contracts";
import { TourPlayer } from "@/components/TourView";
import { useI18n } from "@/i18n/I18nProvider";
import { scenesForUnit, sortUnits, unitHasTour } from "@/lib/manifest";

function pickTourUnit({ units, scenes }: DevelopmentManifest) {
  const sorted = sortUnits(units).filter((u) => unitHasTour(scenes, u.id));
  return sorted.find((u) => u.status === "AVAILABLE") ?? sorted[0];
}

export function ProjectTour({ manifest }: { manifest: DevelopmentManifest }) {
  const { t } = useI18n();
  const unit = pickTourUnit(manifest);
  const { development } = manifest;

  if (!unit) {
    return (
      <div className="relative h-[60svh] bg-slate-900" data-testid="project-no-tour">
        {development.heroImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={development.heroImageUrl} alt="" className="h-full w-full object-cover opacity-80" />
        ) : null}
        <p className="absolute bottom-6 left-6 rounded-full bg-[#0b1220]/75 px-4 py-2 text-sm text-white backdrop-blur">{t.project.noTour}</p>
      </div>
    );
  }

  return (
    <TourPlayer
      embedded
      unitName={development.name}
      unitCode={unit.code}
      scenes={scenesForUnit(manifest.scenes, unit.id)}
      variants={manifest.scenes.filter((s) => s.unitId === unit.id && s.variantOf)}
      initialSceneSlug={undefined}
      plan={manifest.floorPlans.find((p) => p.unitId === unit.id) ?? null}
    />
  );
}
