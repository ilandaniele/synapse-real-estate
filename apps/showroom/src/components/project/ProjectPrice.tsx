"use client";

import type { DevelopmentManifest } from "@synapse/contracts";
import { formatPrice, INTL_LOCALE } from "@synapse/domain";
import { UnitTile } from "@/components/UnitTile";
import { useI18n } from "@/i18n/I18nProvider";
import { sortUnits, unitHasTour } from "@/lib/manifest";

export function ProjectPrice({ manifest }: { manifest: DevelopmentManifest }) {
  const { t, locale } = useI18n();
  const { development, units, scenes } = manifest;
  const priced = units.flatMap((u) => (u.price === null ? [] : [u.price]));
  const lowest = priced.sort((a, b) => Number(a) - Number(b))[0];

  return (
    <>
      <p className="mb-8 text-3xl font-semibold text-slate-900" data-testid="project-price-from">
        {lowest ? t.portfolio.from(formatPrice(lowest, development.currency, INTL_LOCALE[locale])) : t.common.priceOnRequest}
      </p>
      <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 xl:grid-cols-3">
        {sortUnits(units).map((unit) => (
          <UnitTile key={unit.id} unit={unit} hasTour={unitHasTour(scenes, unit.id)} />
        ))}
      </ul>
    </>
  );
}
