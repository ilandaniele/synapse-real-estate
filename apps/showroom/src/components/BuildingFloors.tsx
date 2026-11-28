"use client";

import type { Building, Unit } from "@synapse/contracts";
import { floorAvailability, floorLabel } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { useShowroomStore } from "@/lib/store";

/** One stack per building, top floor first; picking a floor filters the unit grid. */
export function BuildingFloors({ buildings, units }: { buildings: readonly Building[]; units: readonly Unit[] }) {
  const floor = useShowroomStore((s) => s.filters.floor);
  const setFilter = useShowroomStore((s) => s.setFilter);
  const { locale, t } = useI18n();

  return (
    <section aria-label={t.units.floorsTitle} className="mb-6 flex flex-wrap gap-6" data-testid="building-floors">
      {buildings.map((building) => (
        <div key={building.id} className="min-w-56 rounded-xl bg-white p-4 shadow-sm" data-testid="building-stack">
          <h2 className="mb-3 text-sm font-semibold">{building.name}</h2>
          <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
            {floorAvailability(units, building).map(({ level, total, available }) => {
              const active = floor?.buildingId === building.id && floor.level === level;
              return (
                <li key={level}>
                  <button
                    type="button"
                    aria-pressed={active}
                    disabled={total === 0}
                    data-testid="floor-chip"
                    onClick={() => setFilter("floor", active ? null : { buildingId: building.id, level })}
                    className={`flex min-h-11 w-full items-center justify-between gap-4 rounded-md border px-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white hover:border-slate-500"
                    }`}
                  >
                    <span className="font-medium">{floorLabel(level, locale)}</span>
                    <span className={active ? "text-white/80" : "text-slate-600"}>{t.units.floorAvailable(available, total)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </section>
  );
}
