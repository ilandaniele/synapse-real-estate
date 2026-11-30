"use client";

import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import { ArrowRight, MapPin } from "lucide-react";
import type { PortfolioDevelopment } from "@synapse/contracts";
import { localize } from "@synapse/domain";
import { EmptyState, ErrorState, Spinner } from "@synapse/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { setActiveDevelopment, useActiveDevelopment } from "@/lib/active-development";
import { usePortfolio } from "@/lib/portfolio";

function ProjectCard({ item, current, onOpen }: { item: PortfolioDevelopment; current: boolean; onOpen: () => void }) {
  const { t, locale } = useI18n();
  const development = localize(item.development, locale);
  return (
    <li data-testid={`project-${development.slug}`} data-current={current} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition-shadow hover:shadow-md">
      <button type="button" onClick={onOpen} aria-label={t.portfolio.open(development.name)} className="group block w-full text-left">
        <div className="relative aspect-[16/10] bg-slate-200">
          {development.heroImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={development.heroImageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : null}
          {current ? <span className="absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-900">{t.portfolio.current}</span> : null}
        </div>
        <div className="flex flex-col gap-2 p-5">
          <h2 className="text-xl font-semibold text-slate-900">{development.name}</h2>
          {development.tagline ? <p className="text-slate-600">{development.tagline}</p> : null}
          <p className="flex items-center gap-1 text-sm text-slate-500">
            <MapPin aria-hidden="true" className="size-4" />
            {development.city}
          </p>
          <p className="flex items-center justify-between pt-2 text-sm font-medium text-slate-800">
            <span data-testid="project-availability">{t.portfolio.availability(item.availableUnits, item.totalUnits)}</span>
            <ArrowRight aria-hidden="true" className="size-5 text-[var(--brand)] transition-transform group-hover:translate-x-1" />
          </p>
        </div>
      </button>
    </li>
  );
}

export function PortfolioView() {
  const { t } = useI18n();
  const router = useRouter();
  const active = useActiveDevelopment();
  const { data, isPending, error, refetch } = usePortfolio();

  if (isPending) {
    return (
      <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-slate-600" data-testid="page-loading">
        <Spinner label={t.common.loading} />
        <p className="text-sm">{t.portfolio.loading}</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md items-center justify-center text-slate-800">
        <ErrorState message={t.portfolio.error} retryLabel={t.common.retry} onRetry={() => void refetch()} />
      </div>
    );
  }

  const { organization, developments } = data;
  const open = (slug: string) => {
    setActiveDevelopment(slug);
    router.push("/");
  };

  return (
    <div style={{ "--brand": organization.brandColor } as CSSProperties} data-testid="portfolio">
      <section className="bg-[var(--brand)] px-4 py-16 text-white lg:px-8 lg:py-24" data-testid="portfolio-brand">
        <div className="mx-auto max-w-[1600px]">
          {organization.logoUrl ? (
            <div className="mb-8 w-fit rounded-2xl bg-white p-4 shadow-lg lg:p-6">
              <img src={organization.logoUrl} alt={organization.name} data-testid="portfolio-logo" className="h-20 w-auto max-w-[min(80vw,28rem)] object-contain lg:h-32" />
            </div>
          ) : null}
          <p className="text-sm tracking-[0.2em] text-white/70 uppercase">{t.portfolio.title}</p>
          <h1 className="mt-3 text-4xl font-semibold text-balance lg:text-6xl" data-testid="portfolio-name">
            {organization.name}
          </h1>
          {organization.tagline ? <p className="mt-4 max-w-2xl text-lg text-white/85 text-pretty">{organization.tagline}</p> : null}
        </div>
      </section>
      <div className="mx-auto max-w-[1600px] px-4 py-12 lg:px-8">
        {developments.length === 0 ? (
          <EmptyState title={t.portfolio.empty} description={t.common.comeBackSoon} />
        ) : (
          <ul className="m-0 grid list-none grid-cols-1 gap-6 p-0 sm:grid-cols-2 xl:grid-cols-3" data-testid="portfolio-projects">
            {developments.map((item) => (
              <ProjectCard key={item.development.id} item={item} current={item.development.slug === active} onOpen={() => open(item.development.slug)} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
