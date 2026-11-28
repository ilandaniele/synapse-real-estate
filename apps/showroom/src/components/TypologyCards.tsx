"use client";

import type { Unit } from "@synapse/contracts";
import { formatPrice, INTL_LOCALE, summarizeTypologies } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { formatArea } from "@/lib/format";
import { useShowroomStore } from "@/lib/store";

/** One card per typology; picking a card filters the unit grid to that typology. */
export function TypologyCards({ units, currency }: { units: readonly Unit[]; currency: string }) {
  const unitType = useShowroomStore((s) => s.filters.unitType);
  const setFilter = useShowroomStore((s) => s.setFilter);
  const { locale, t } = useI18n();
  const typologies = summarizeTypologies(units);
  if (typologies.length < 2) return null;

  const range = (min: number, max: number, format: (n: number) => string) => (min === max ? format(min) : `${format(min)} – ${format(max)}`);

  return (
    <section aria-label={t.units.typologiesTitle} className="mb-6" data-testid="typology-cards">
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
        {typologies.map((typology) => {
          const active = unitType === typology.unitType;
          return (
            <li key={typology.unitType}>
              <button
                type="button"
                aria-pressed={active}
                data-testid="typology-card"
                onClick={() => setFilter("unitType", active ? "" : typology.unitType)}
                className={`flex min-h-11 w-full flex-col gap-1 rounded-xl border p-4 text-left text-sm shadow-sm transition-colors ${
                  active ? "border-slate-900 bg-slate-900 text-white" : "border-transparent bg-white hover:border-slate-400"
                }`}
              >
                <span className="text-base font-semibold">{typology.unitType}</span>
                <span className={active ? "text-white/80" : "text-slate-600"}>
                  {range(typology.minArea, typology.maxArea, (n) => formatArea(n, locale))} · {range(typology.minBedrooms, typology.maxBedrooms, String)} {t.specs.bedrooms.toLowerCase()}
                </span>
                <span className={active ? "text-white/80" : "text-slate-600"}>{t.units.floorAvailable(typology.available, typology.total)}</span>
                {typology.fromPrice ? <span className="font-medium">{t.units.fromPrice(formatPrice(typology.fromPrice, currency, INTL_LOCALE[locale]))}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
