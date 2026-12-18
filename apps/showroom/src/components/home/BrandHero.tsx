"use client";

import { ArrowDown } from "lucide-react";
import type { Organization } from "@synapse/contracts";
import { useI18n } from "@/i18n/I18nProvider";
import { whatsappLink } from "@/lib/whatsapp";
import { BTN_PRIMARY } from "../UnitCard";
import { WhatsAppIcon } from "../WhatsAppIcon";

const BTN_GHOST =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/40 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20 active:scale-[0.97]";

export function BrandHero({ organization, imageUrl }: { organization: Organization; imageUrl: string | null }) {
  const { t } = useI18n();
  const { logoUrl, name, tagline, whatsappNumber } = organization;

  return (
    <section
      className="relative flex min-h-[calc(100svh-3.5rem)] items-center justify-center overflow-hidden bg-brand text-white"
      data-testid="portfolio-brand"
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={t.portfolio.heroAlt(name)} data-testid="hero-image" fetchPriority="high" className="hero-parallax absolute inset-0 h-full w-full object-cover" />
      ) : null}
      <div aria-hidden="true" className="absolute inset-0 bg-brand/55" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand via-transparent to-brand/40" />
      <div className="hero-enter relative flex w-full max-w-5xl flex-col items-center px-4 py-20 text-center">
        {logoUrl ? (
          <div className="rounded-3xl bg-white px-8 py-6 shadow-2xl sm:px-14 sm:py-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoUrl} alt={name} data-testid="portfolio-logo" className="h-auto max-h-[34svh] w-[min(78vw,36rem)] object-contain" />
          </div>
        ) : null}
        <h1 className={logoUrl ? "sr-only" : "text-5xl font-semibold text-balance sm:text-6xl lg:text-7xl"} data-testid="portfolio-name">
          {name}
        </h1>
        {tagline ? <p className="mt-8 max-w-2xl text-lg text-pretty text-white/90 sm:text-2xl">{tagline}</p> : null}
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <a href="#proyectos" className={`${BTN_PRIMARY} gap-2 px-6 active:scale-[0.97]`} data-testid="portfolio-explore">
            {t.portfolio.explore} <ArrowDown aria-hidden="true" size={16} />
          </a>
          {whatsappNumber ? (
            <a href={whatsappLink(whatsappNumber, t.whatsapp.message(name))} target="_blank" rel="noopener noreferrer" className={BTN_GHOST} data-testid="hero-whatsapp">
              <WhatsAppIcon className="size-5" /> {t.portfolio.whatsapp}
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
