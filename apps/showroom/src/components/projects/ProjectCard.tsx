"use client";

import Link from "next/link";
import { DoorOpen, Layers, MapPin } from "lucide-react";
import type { PortfolioDevelopment } from "@synapse/contracts";
import { CONSTRUCTION_STAGE_LABELS, formatPrice, INTL_LOCALE, localize } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { formatMonth } from "@/lib/format";

const LIVING_ROOM = 1;

export const CARD_LINK =
  "group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition-[transform,box-shadow] duration-300 ease-[var(--ease-out-strong)] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97]";
const POSTER_LINK =
  "group relative flex aspect-[3/4] flex-col overflow-hidden rounded-2xl bg-slate-800 text-white shadow-sm transition-[transform,box-shadow] duration-300 ease-[var(--ease-out-strong)] hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.98]";
export const CARD_IMAGE = "h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-out-strong)] group-hover:scale-[1.03]";

export function ProjectCard({ item }: { item: PortfolioDevelopment }) {
  const { t, locale } = useI18n();
  const development = localize(item.development, locale);
  const place = [development.address, development.city].filter(Boolean).join(", ");
  const facts = [
    development.floors ? { icon: Layers, text: t.portfolio.floors(development.floors) } : null,
    item.bedroomsMin !== null && item.bedroomsMax !== null
      ? { icon: DoorOpen, text: t.portfolio.rooms(item.bedroomsMin + LIVING_ROOM, item.bedroomsMax + LIVING_ROOM) }
      : null,
  ].filter((fact) => fact !== null);

  const chips = [
    item.priceFrom ? { testId: "project-price", text: t.portfolio.from(formatPrice(item.priceFrom, development.currency, INTL_LOCALE[locale])), solid: true } : null,
    development.deliveryDate ? { testId: "project-delivery", text: t.portfolio.delivery(formatMonth(development.deliveryDate, locale)), solid: false } : null,
  ].filter((chip) => chip !== null);

  return (
    <li data-testid={`project-${development.slug}`}>
      <Link href={`/proyectos/${development.slug}`} aria-label={t.portfolio.open(development.name)} className={POSTER_LINK}>
        {development.heroImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={development.heroImageUrl} alt="" loading="lazy" className={`absolute inset-0 ${CARD_IMAGE}`} />
        ) : null}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/10" />
        {development.constructionStage ? (
          <span data-testid="project-stage" className="absolute top-4 left-4 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-slate-900">
            {CONSTRUCTION_STAGE_LABELS[locale][development.constructionStage]}
          </span>
        ) : null}
        <div className="relative mt-auto flex flex-col gap-2 p-5">
          <h3 className="text-2xl font-semibold text-balance">{development.name}</h3>
          {place ? (
            <p className="flex items-center gap-1.5 text-sm text-white/80">
              <MapPin aria-hidden="true" className="size-4 shrink-0" />
              {place}
            </p>
          ) : null}
          {chips.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {chips.map(({ testId, text, solid }) => (
                <li key={testId} data-testid={testId} className={solid ? "rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-900" : "rounded-full border border-white/60 px-3 py-1 text-xs font-semibold"}>
                  {text}
                </li>
              ))}
            </ul>
          ) : null}
          {facts.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 border-t border-white/20 p-0 pt-3 text-sm text-white/85">
              {facts.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-1.5">
                  <Icon aria-hidden="true" className="size-4" />
                  {text}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="sr-only" data-testid="project-availability">
            {t.portfolio.availability(item.availableUnits, item.totalUnits)}
          </p>
        </div>
      </Link>
    </li>
  );
}
