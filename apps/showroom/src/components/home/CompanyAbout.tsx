"use client";

import type { Organization, PortfolioDevelopment } from "@synapse/contracts";
import { useI18n } from "@/i18n/I18nProvider";

export function CompanyAbout({ organization, developments }: { organization: Organization; developments: readonly PortfolioDevelopment[] }) {
  const { t } = useI18n();
  if (!organization.about) return null;
  const available = developments.reduce((sum, item) => sum + item.availableUnits, 0);
  const stats = [
    { value: developments.length, label: t.portfolio.stats.projects },
    { value: available, label: t.portfolio.stats.available },
  ];

  return (
    <section id="empresa" aria-labelledby="empresa-title" className="scroll-mt-16 bg-white" data-testid="portfolio-about">
      <div className="mx-auto grid max-w-[1600px] gap-10 px-4 py-16 lg:grid-cols-[2fr_3fr] lg:gap-20 lg:px-8 lg:py-24">
        <div>
          <p className="text-sm font-semibold tracking-[0.2em] text-slate-500 uppercase">{t.portfolio.aboutEyebrow}</p>
          <h2 id="empresa-title" className="mt-3 text-3xl font-semibold text-balance text-slate-900 lg:text-5xl">
            {organization.name}
          </h2>
        </div>
        <div>
          <p className="text-lg leading-relaxed text-pretty whitespace-pre-line text-slate-700">{organization.about}</p>
          <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-slate-200 pt-8">
            {stats.map(({ value, label }) => (
              <div key={label}>
                <dt className="text-sm text-slate-600">{label}</dt>
                <dd className="mt-1 text-4xl font-semibold text-slate-900 tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
