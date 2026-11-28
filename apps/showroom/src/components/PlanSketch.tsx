"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Unit } from "@synapse/contracts";
import { PUBLIC_STATUSES, STATUS_LABELS, STATUS_META } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { BTN_PRIMARY } from "./UnitCard";

const WIDTH = 1000;
const HEIGHT = 340;
const MARGIN = 40;
const GAP = 18;
const ROAD_Y = HEIGHT / 2;
const PLOT_DEPTH = 110;

/** Schematic site plan of the villas, drawn stroke by stroke as it scrolls into view. */
export function PlanSketch({ units }: { units: readonly Unit[] }) {
  const { locale, t } = useI18n();
  const villas = units.filter((u) => u.buildingId === null);
  if (villas.length === 0) return null;

  const perRow = Math.ceil(villas.length / 2);
  const plotWidth = (WIDTH - 2 * MARGIN - GAP * (perRow - 1)) / perRow;
  const legend = PUBLIC_STATUSES.filter((s) => villas.some((u) => u.status === s));

  return (
    <section aria-labelledby="plan-title" data-testid="home-plan" className="snap-start bg-[#0b1220] text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 lg:grid-cols-[1fr_2fr] lg:items-center lg:px-8">
        <div className="reveal">
          <h2 id="plan-title" className="text-2xl font-semibold">{t.home.plan.title}</h2>
          <p className="mt-3 text-white/75">{t.home.plan.text}</p>
          <ul className="m-0 mt-4 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm text-white/80">
            {legend.map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: STATUS_META[s].color }} />
                {STATUS_LABELS[locale][s]}
              </li>
            ))}
          </ul>
          <Link href="/masterplan" data-testid="home-plan-cta" className={`${BTN_PRIMARY} mt-6 gap-2`}>
            {t.home.plan.cta} <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="plan-sketch w-full">
          <path
            className="plan-draw"
            pathLength={1}
            d={`M 0 ${ROAD_Y} C ${WIDTH * 0.3} ${ROAD_Y - 30}, ${WIDTH * 0.7} ${ROAD_Y + 30}, ${WIDTH} ${ROAD_Y}`}
            fill="none"
            stroke="#f0d79a"
            strokeWidth={3}
            strokeDasharray="1"
          />
          {villas.map((unit, i) => {
            const top = i < perRow;
            const x = MARGIN + (i % perRow) * (plotWidth + GAP);
            const y = top ? ROAD_Y - 30 - PLOT_DEPTH : ROAD_Y + 30;
            return (
              <g key={unit.id} data-testid={`home-plan-plot-${unit.code}`}>
                <rect className="plan-fill" x={x} y={y} width={plotWidth} height={PLOT_DEPTH} rx={6} fill={STATUS_META[unit.status].color} fillOpacity={0.25} />
                <rect className="plan-draw" pathLength={1} x={x} y={y} width={plotWidth} height={PLOT_DEPTH} rx={6} fill="none" stroke="white" strokeWidth={2} strokeDasharray="1" />
                <text x={x + plotWidth / 2} y={y + PLOT_DEPTH / 2 + 9} textAnchor="middle" fontSize={26} fill="white">
                  {unit.code}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
