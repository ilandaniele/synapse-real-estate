"use client";

import type { PortfolioDevelopment } from "@synapse/contracts";
import { PROJECT_CATEGORIES, PROJECT_CATEGORY_LABELS } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { ProjectCard } from "./ProjectCard";

const OTHER = "OTHER";

export function ProjectRows({ developments }: { developments: readonly PortfolioDevelopment[] }) {
  const { t, locale } = useI18n();
  const categories = PROJECT_CATEGORIES.map((category) => ({ category: category as string, title: PROJECT_CATEGORY_LABELS[locale][category] }));
  const rows = [...categories, { category: OTHER, title: t.portfolio.other }]
    .map(({ category, title }) => ({
      category,
      title,
      items: developments.filter((item) => (item.development.category ?? OTHER) === category),
    }))
    .filter((row) => row.items.length > 0);

  return (
    <div className="flex flex-col gap-14" data-testid="portfolio-projects">
      {rows.map((row) => (
        <section key={row.category} aria-labelledby={`row-${row.category}`} data-testid={`category-${row.category}`}>
          <h2 id={`row-${row.category}`} className="mb-5 border-b border-slate-300 pb-3 text-sm font-semibold tracking-[0.2em] text-slate-700 uppercase">
            {row.title}
          </h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {row.items.map((item) => (
              <ProjectCard key={item.development.id} item={item} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
