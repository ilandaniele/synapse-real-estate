"use client";

import Link from "next/link";
import { Eye, Layers, X, type LucideIcon } from "lucide-react";
import type { Unit } from "@synapse/contracts";
import { Price, StatusBadge } from "@synapse/ui";
import { INTL_LOCALE } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { formatArea } from "@/lib/format";

export const BTN_PRIMARY =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-brand transition-colors hover:brightness-110";
export const BTN_SECONDARY =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-white/40 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10";

/** Special 3D views of one unit: roofless (cutaway) or standing on its balcony. */
export type UnitView = "cutaway" | "balcony";

const VIEW_ICONS: Record<UnitView, LucideIcon> = { cutaway: Layers, balcony: Eye };
const ALL_VIEWS = Object.keys(VIEW_ICONS) as UnitView[];

interface UnitCardProps {
  unit: Unit;
  hasTour: boolean;
  onClose: () => void;
  /** Active 3D view of the unit; the view toggles are hidden without a handler. */
  view?: UnitView | null;
  onToggleView?: (view: UnitView) => void;
  views?: readonly UnitView[];
}

/** Floating unit summary shown over the masterplan; in the roofless view it lists every floor area. */
export function UnitCard({ unit, hasTour, onClose, view = null, onToggleView, views = ALL_VIEWS }: UnitCardProps) {
  const { locale, t } = useI18n();
  const cutaway = view === "cutaway";
  return (
    <section
      data-testid="unit-card"
      data-unit-code={unit.code}
      aria-label={t.unitCard.summary(unit.name)}
      className="rounded-xl border border-white/15 bg-brand/90 p-4 text-white shadow-2xl backdrop-blur"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-white/60">{t.unitCard.unit(unit.code)}</p>
          <h2 className="text-xl font-semibold">{unit.name}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.unitCard.close}
          data-testid="unit-card-close"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-white/20 hover:bg-white/10"
        >
          <X aria-hidden="true" size={18} />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span className="inline-flex rounded-full bg-white">
          <StatusBadge status={unit.status} locale={locale} />
        </span>
        <Price amount={unit.price} currency={unit.currency} locale={INTL_LOCALE[locale]} onRequestLabel={t.common.priceOnRequest} className="text-lg font-semibold text-[#f0d79a]" />
      </div>
      {cutaway ? <h3 className="mt-3 text-xs uppercase tracking-widest text-white/60">{t.unitCard.surfaces}</h3> : null}
      <dl data-testid="unit-card-specs" className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-white/60">{t.specs.interiorArea}</dt>
        <dd className="text-right">{formatArea(unit.interiorArea, locale)}</dd>
        {cutaway ? (
          <>
            <dt className="text-white/60">{t.specs.terrace}</dt>
            <dd className="text-right">{formatArea(unit.terraceArea, locale)}</dd>
            <dt className="text-white/60">{t.unitCard.builtTotal}</dt>
            <dd className="text-right font-semibold">{formatArea(unit.interiorArea + unit.terraceArea, locale)}</dd>
          </>
        ) : null}
        <dt className="text-white/60">{t.specs.plot}</dt>
        <dd className="text-right">{formatArea(unit.plotArea, locale)}</dd>
        <dt className="text-white/60">{t.specs.bedrooms}</dt>
        <dd className="text-right">{unit.bedrooms}</dd>
        <dt className="text-white/60">{t.specs.bathrooms}</dt>
        <dd className="text-right">{unit.bathrooms}</dd>
      </dl>
      <div className="mt-4 grid grid-cols-2 gap-2 md:flex md:flex-wrap">
        <Link href={`/unidades/${unit.slug}`} data-testid="unit-card-sheet-link" className={BTN_PRIMARY}>
          {t.common.viewSheet}
        </Link>
        {hasTour ? (
          <Link href={`/tour/${unit.slug}`} data-testid="unit-card-tour-link" className={BTN_SECONDARY}>
            {t.common.tour360}
          </Link>
        ) : null}
        {onToggleView
          ? views.map((kind) => {
              const Icon = VIEW_ICONS[kind];
              const pressed = view === kind;
              return (
                <button key={kind} type="button" onClick={() => onToggleView(kind)} aria-pressed={pressed} data-testid={`unit-card-${kind}`} className={`${BTN_SECONDARY} gap-2 ${pressed ? "bg-white/15" : ""}`}>
                  <Icon aria-hidden="true" size={16} />
                  {t.unitCard[kind]}
                </button>
              );
            })
          : null}
      </div>
    </section>
  );
}
