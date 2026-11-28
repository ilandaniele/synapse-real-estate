"use client";

import { useId } from "react";
import { Moon, Sun } from "lucide-react";
import { HOURS_IN_DAY, formatHour, isNightHour } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";

/** Hour slider that drives the masterplan's sun, sky and lit interiors. */
export function TimeOfDaySlider({ hour, onChange, className }: { hour: number; onChange: (hour: number) => void; className?: string }) {
  const { t } = useI18n();
  const id = useId();
  const Icon = isNightHour(hour) ? Moon : Sun;

  return (
    <div className={`flex min-h-11 items-center gap-2 rounded-full bg-[#0b1220]/85 px-4 text-sm text-white shadow-lg backdrop-blur ${className ?? ""}`}>
      <Icon aria-hidden="true" size={16} className="shrink-0 text-[#f0d79a]" />
      <label htmlFor={id} className="sr-only">
        {t.masterplan.timeOfDay}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={HOURS_IN_DAY - 1}
        step={1}
        value={hour}
        aria-valuetext={formatHour(hour)}
        data-testid="time-of-day"
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-11 w-28 cursor-pointer accent-[#d9b46a] md:w-40"
      />
      <output htmlFor={id} className="w-11 text-right tabular-nums" data-testid="time-of-day-value">
        {formatHour(hour)}
      </output>
    </div>
  );
}
