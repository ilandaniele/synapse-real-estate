"use client";

import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import type { Development, Organization } from "@synapse/contracts";
import { useI18n } from "@/i18n/I18nProvider";
import { whatsappLink } from "@/lib/whatsapp";
import { BTN_PRIMARY } from "../UnitCard";
import { WhatsAppIcon } from "../WhatsAppIcon";

const BTN_GHOST =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/50 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20 active:scale-[0.97]";

type Featured = Pick<Development, "slug" | "name" | "city" | "heroImageUrl">;

export function BrandHero({ organization, featured }: { organization: Organization; featured: Featured | null }) {
  const { t } = useI18n();
  const { name, tagline, whatsappNumber } = organization;

  return (
    <section className="relative flex min-h-[calc(100svh-4rem)] items-end overflow-hidden bg-brand text-white" data-testid="portfolio-brand">
      {featured?.heroImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={featured.heroImageUrl}
          alt={t.portfolio.heroAlt(featured.name)}
          data-testid="hero-image"
          fetchPriority="high"
          className="hero-parallax absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/5" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-black/40 to-transparent" />
      <div className="hero-enter relative mx-auto w-full max-w-[1600px] px-4 pt-32 pb-12 lg:px-10 lg:pb-16">
        <h1 className="sr-only" data-testid="portfolio-name">
          {name}
        </h1>
        {tagline ? <p className="max-w-3xl text-3xl leading-tight font-semibold text-balance sm:text-4xl lg:text-5xl">{tagline}</p> : null}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a href="#proyectos" className={`${BTN_PRIMARY} gap-2 px-6 active:scale-[0.97]`} data-testid="portfolio-explore">
            {t.portfolio.explore} <ArrowDown aria-hidden="true" size={16} />
          </a>
          {whatsappNumber ? (
            <a href={whatsappLink(whatsappNumber, t.whatsapp.message(name))} target="_blank" rel="noopener noreferrer" className={BTN_GHOST} data-testid="hero-whatsapp">
              <WhatsAppIcon className="size-5" /> {t.portfolio.whatsapp}
            </a>
          ) : null}
        </div>
        {featured ? (
          <Link
            href={`/proyectos/${featured.slug}`}
            data-testid="hero-project"
            className="mt-10 inline-flex min-h-11 items-center gap-2 text-xs font-semibold tracking-[0.16em] text-white/85 uppercase transition-colors hover:text-white"
          >
            {[featured.name, featured.city].filter(Boolean).join(" · ")} <ArrowRight aria-hidden="true" size={14} />
          </Link>
        ) : null}
      </div>
    </section>
  );
}
