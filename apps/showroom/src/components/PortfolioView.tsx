"use client";

import type { PortfolioDevelopment } from "@synapse/contracts";
import { EmptyState, ErrorState, Spinner } from "@synapse/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { usePortfolio } from "@/lib/portfolio";
import { WALKTHROUGHS_ENABLED } from "@/lib/walkthroughs";
import { BrandHero } from "./home/BrandHero";
import { CompanyAbout } from "./home/CompanyAbout";
import { ProjectRows } from "./projects/ProjectRows";
import { WalkthroughRow } from "./projects/WalkthroughRow";

function heroImage(developments: readonly PortfolioDevelopment[]): string | null {
  const building = developments.find((item) => item.development.category === "MULTIFAMILY" && item.development.heroImageUrl);
  return (building ?? developments.find((item) => item.development.heroImageUrl))?.development.heroImageUrl ?? null;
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
    <div data-testid="portfolio">
      {withHero ? (
        <>
          <BrandHero organization={organization} imageUrl={heroImage(developments)} />
          <CompanyAbout organization={organization} developments={developments} />
        </>
      ) : null}
      <div id="proyectos" className="mx-auto max-w-[1600px] scroll-mt-14 px-4 py-14 lg:px-8 lg:py-20">
        <Heading className="mb-10 text-3xl font-semibold lg:text-4xl">{t.portfolio.title}</Heading>
        {developments.length === 0 ? <EmptyState title={t.portfolio.empty} description={t.common.comeBackSoon} /> : <ProjectRows developments={developments} />}
        {WALKTHROUGHS_ENABLED ? <WalkthroughRow /> : null}
      </div>
    </div>
  );
}
