"use client";

import type { DevelopmentManifest } from "@synapse/contracts";
import { CONSTRUCTION_STAGE_LABELS } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { formatArea, formatMonth } from "@/lib/format";

const LIVING_ROOM = 1;

function range(values: number[], format: (n: number) => string): string | null {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? format(min) : `${format(min)} – ${format(max)}`;
}

export function ProjectFeatures({ manifest }: { manifest: DevelopmentManifest }) {
  const { t, locale } = useI18n();
  const { development, units } = manifest;
  const available = units.filter((u) => u.status === "AVAILABLE").length;
  const facts = [
    { label: t.project.facts.stage, value: development.constructionStage ? CONSTRUCTION_STAGE_LABELS[locale][development.constructionStage] : null },
    { label: t.project.facts.delivery, value: development.deliveryDate ? formatMonth(development.deliveryDate, locale) : null },
    { label: t.project.facts.floors, value: development.floors ? String(development.floors) : null },
    { label: t.project.facts.rooms, value: range(units.map((u) => u.bedrooms + LIVING_ROOM), String) },
    { label: t.project.facts.area, value: range(units.map((u) => u.interiorArea), (m2) => formatArea(m2, locale)) },
    { label: t.project.facts.units, value: units.length > 0 ? t.portfolio.availability(available, units.length) : null },
  ].filter((fact) => fact.value !== null);

  return (
    <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
      <p className="text-lg leading-relaxed text-slate-700">{development.description}</p>
      <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-5" data-testid="project-facts">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-xs tracking-wide text-slate-500 uppercase">{fact.label}</dt>
            <dd className="m-0 mt-1 text-lg font-semibold text-slate-900">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
