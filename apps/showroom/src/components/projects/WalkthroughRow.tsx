"use client";

import { Box } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { WALKTHROUGHS, walkthroughUrl } from "@/lib/walkthroughs";
import { CARD_IMAGE, CARD_LINK } from "./ProjectCard";

export function WalkthroughRow() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="row-walkthroughs" className="mt-14" data-testid="walkthroughs">
      <h2 id="row-walkthroughs" className="mb-5 border-b border-slate-300 pb-3 text-sm font-semibold tracking-[0.2em] text-slate-700 uppercase">
        {t.walkthroughs.title}
      </h2>
      <ul className="m-0 grid list-none grid-cols-1 gap-6 p-0 sm:grid-cols-2 xl:grid-cols-3">
        {WALKTHROUGHS.map(({ slug, name, kind }) => (
          <li key={slug} data-testid={`walkthrough-${slug}`}>
            <a href={walkthroughUrl(slug)} aria-label={t.walkthroughs.open(name)} className={CARD_LINK}>
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${walkthroughUrl(slug)}portada.webp`} alt="" loading="lazy" className={CARD_IMAGE} />
              </div>
              <div className="flex flex-1 flex-col gap-2 p-5">
                <h3 className="text-xl font-semibold text-slate-900">{name}</h3>
                <p className="flex items-center gap-1.5 text-sm text-slate-600">
                  <Box aria-hidden="true" className="size-4 shrink-0" />
                  {t.walkthroughs.kinds[kind]}
                </p>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
