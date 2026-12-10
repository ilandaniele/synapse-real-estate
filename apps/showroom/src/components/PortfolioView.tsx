"use client";

import type { CSSProperties } from "react";
import { ArrowDown } from "lucide-react";
import type { Organization, PortfolioDevelopment } from "@synapse/contracts";
import { EmptyState, ErrorState, Spinner } from "@synapse/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { usePortfolio } from "@/lib/portfolio";
import { WALKTHROUGHS_ENABLED } from "@/lib/walkthroughs";
import { ProjectRows } from "./projects/ProjectRows";
import { WalkthroughRow } from "./projects/WalkthroughRow";
import { BTN_PRIMARY } from "./UnitCard";

function heroImage(developments: readonly PortfolioDevelopment[]): string | null {
  const building = developments.find((item) => item.development.category === "MULTIFAMILY" && item.development.heroImageUrl);
  return (building ?? developments.find((item) => item.development.heroImageUrl))?.development.heroImageUrl ?? null;
}

function BrandHero({ organization, imageUrl }: { organization: Organization; imageUrl: string | null }) {
  const { t } = useI18n();
  return (
    <section
      className="relative flex min-h-[calc(100svh-3.5rem)] items-end overflow-hidden bg-[#0b1220] text-white"
      data-testid="portfolio-brand"
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={t.portfolio.heroAlt(organization.name)} data-testid="hero-image" fetchPriority="high" className="hero-parallax absolute inset-0 h-full w-full object-cover" />
      ) : null}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0b1220] via-[#0b1220]/45 to-[#0b1220]/10" />
      <div className="hero-enter relative mx-auto w-full max-w-[1600px] px-4 pt-24 pb-14 lg:px-8 lg:pb-20">
        {organization.logoUrl ? (
          <div className="mb-8 w-fit rounded-2xl bg-white p-4 shadow-lg lg:p-6">
            <img src={organization.logoUrl} alt={organization.name} data-testid="portfolio-logo" className="h-16 w-auto max-w-[min(80vw,24rem)] object-contain lg:h-24" />
          </div>
        ) : null}
        <h1 className="max-w-4xl text-4xl font-semibold text-balance sm:text-5xl lg:text-7xl" data-testid="portfolio-name">
          {organization.name}
        </h1>
        {organization.tagline ? <p className="mt-4 max-w-2xl text-lg text-pretty text-white/85 sm:text-xl">{organization.tagline}</p> : null}
        <div>
          <a href="#proyectos" className={`${BTN_PRIMARY} mt-8 gap-2 px-6 active:scale-[0.97]`} data-testid="portfolio-explore">
            {t.portfolio.explore} <ArrowDown aria-hidden="true" size={16} />
          </a>
        </div>
      </div>
    </section>
  );
}

export function PortfolioView({ withHero = false }: { withHero?: boolean }) {
  const { t } = useI18n();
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
  const Heading = withHero ? "h2" : "h1";
  return (
    <div style={{ "--brand": organization.brandColor } as CSSProperties} data-testid="portfolio">
      {withHero ? <BrandHero organization={organization} imageUrl={heroImage(developments)} /> : null}
      <div id="proyectos" className="mx-auto max-w-[1600px] scroll-mt-14 px-4 py-14 lg:px-8 lg:py-20">
        <Heading className="mb-10 text-3xl font-semibold lg:text-4xl">{t.portfolio.title}</Heading>
        {developments.length === 0 ? <EmptyState title={t.portfolio.empty} description={t.common.comeBackSoon} /> : <ProjectRows developments={developments} />}
        {WALKTHROUGHS_ENABLED ? <WalkthroughRow /> : null}
      </div>
    </div>
  );
}
