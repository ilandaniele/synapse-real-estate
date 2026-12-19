"use client";

import { LOCALES } from "@synapse/domain";
import { useI18n } from "./I18nProvider";

export function LocaleSwitch() {
  const { locale, t, setLocale } = useI18n();
  return (
    <div role="group" aria-label={t.header.language} className="flex shrink-0 items-center" data-testid="locale-switch">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === locale}
          data-testid={`locale-${l}`}
          onClick={() => setLocale(l)}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-1.5 text-xs font-semibold tracking-[0.16em] uppercase transition-colors ${
            l === locale ? "text-slate-950 underline decoration-accent decoration-2 underline-offset-[6px]" : "text-slate-500 hover:text-slate-950"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
