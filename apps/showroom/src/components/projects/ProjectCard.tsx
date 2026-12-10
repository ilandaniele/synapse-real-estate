"use client";

import Link from "next/link";
import { CalendarDays, Layers, MapPin, DoorOpen } from "lucide-react";
import type { PortfolioDevelopment } from "@synapse/contracts";
import { CONSTRUCTION_STAGE_LABELS, formatPrice, INTL_LOCALE, localize } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { formatMonth } from "@/lib/format";

const LIVING_ROOM = 1;

export const CARD_LINK =
  "group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition-[transform,box-shadow] duration-300 ease-[var(--ease-out-strong)] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97]";
export const CARD_IMAGE = "h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-out-strong)] group-hover:scale-[1.03]";

export function ProjectCard({ item }: { item: PortfolioDevelopment }) {
  const { t, locale } = useI18n();
  const development = localize(item.development, locale);
  const place = [development.address, development.city].filter(Boolean).join(", ");
  const facts = [
    development.deliveryDate ? { icon: CalendarDays, text: t.portfolio.delivery(formatMonth(development.deliveryDate, locale)) } : null,
    development.floors ? { icon: Layers, text: t.portfolio.floors(development.floors) } : null,
    item.bedroomsMin !== null && item.bedroomsMax !== null
      ? { icon: DoorOpen, text: t.portfolio.rooms(item.bedroomsMin + LIVING_ROOM, item.bedroomsMax + LIVING_ROOM) }
      : null,
  ].filter((fact) => fact !== null);

  return (
    <li data-testid={`project-${development.slug}`}>
      <Link
        href={`/proyectos/${development.slug}`}
        aria-label={t.portfolio.open(development.name)}
        className={CARD_LINK}
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-200">
          {development.heroImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={development.heroImageUrl}
              alt=""
              loading="lazy"
              className={CARD_IMAGE}
            />
          ) : null}
          {development.constructionStage ? (
            <span data-testid="project-stage" className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold tracking-wide text-slate-900 uppercase">
              {CONSTRUCTION_STAGE_LABELS[locale][development.constructionStage]}
            </span>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-5">
          <h3 className="text-xl font-semibold text-slate-900">{development.name}</h3>
          <p className="flex items-center gap-1.5 text-sm text-slate-600">
            <MapPin aria-hidden="true" className="size-4 shrink-0" />
            {place}
          </p>
          {item.priceFrom ? (
            <p className="text-lg font-semibold text-slate-900" data-testid="project-price">
              {t.portfolio.from(formatPrice(item.priceFrom, development.currency, INTL_LOCALE[locale]))}
            </p>
          ) : null}
          <ul className="m-0 mt-auto flex list-none flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 p-0 pt-3 text-sm text-slate-700">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5">
                <Icon aria-hidden="true" className="size-4 text-slate-500" />
                {text}
              </li>
            ))}
          </ul>
          <p className="sr-only" data-testid="project-availability">
            {t.portfolio.availability(item.availableUnits, item.totalUnits)}
          </p>
        </div>
      </Link>
    </li>
  );
}
