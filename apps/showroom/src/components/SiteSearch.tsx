"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Search } from "lucide-react";
import { CONSTRUCTION_STAGE_LABELS, localize, PROJECT_CATEGORY_LABELS } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { usePortfolio } from "@/lib/portfolio";
import { searchSite, type SearchEntry } from "@/lib/site-search";
import { Modal } from "./Modal";

function useSearchEntries(): SearchEntry[] {
  const { t, locale } = useI18n();
  const { data } = usePortfolio();
  return useMemo(() => {
    const pages: SearchEntry[] = [
      { href: "/", title: t.header.nav.inicio, detail: t.search.page, text: `${data?.organization.tagline ?? ""} ${data?.organization.about ?? ""}` },
      { href: "/proyectos", title: t.header.nav.proyectos, detail: t.search.page, text: t.portfolio.title },
      { href: "/contacto", title: t.header.nav.contacto, detail: t.search.page, text: t.search.contactText },
      { href: "/cotizar", title: t.search.valuation, detail: t.search.page, text: t.search.valuationText },
      { href: "/privacidad", title: t.footer.privacy, detail: t.search.page, text: "" },
    ];
    const projects = (data?.developments ?? []).map(({ development: raw }) => {
      const development = localize(raw, locale);
      const labels = [
        development.category ? PROJECT_CATEGORY_LABELS[locale][development.category] : "",
        development.constructionStage ? CONSTRUCTION_STAGE_LABELS[locale][development.constructionStage] : "",
      ];
      return {
        href: `/proyectos/${development.slug}`,
        title: development.name,
        detail: [development.address, development.city].filter(Boolean).join(", "),
        text: [development.tagline, development.description, ...labels].join(" "),
      };
    });
    return [...projects, ...pages];
  }, [data, locale, t]);
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const entries = useSearchEntries();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const results = searchSite(entries, query);

  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <Modal title={t.search.title} onClose={onClose} testId="site-search" className="h-[min(30rem,80dvh)] max-w-xl">
      <label className="relative block">
        <span className="sr-only">{t.search.label}</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-white/60" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search.placeholder}
          data-testid="site-search-input"
          className="min-h-12 w-full rounded-lg border border-white/20 bg-white/10 pr-3 pl-11 text-base text-white placeholder:text-white/50"
        />
      </label>
      <div aria-live="polite" className="mt-3 overflow-y-auto">
        {query.trim() && results.length === 0 ? <p className="py-6 text-center text-sm text-white/70">{t.search.empty}</p> : null}
        <ul className="m-0 flex list-none flex-col gap-1 p-0" data-testid="site-search-results">
          {results.map((entry) => (
            <li key={entry.href}>
              <Link href={entry.href} onClick={onClose} className="flex min-h-12 flex-col justify-center rounded-lg px-3 py-2 transition-colors hover:bg-white/10">
                <span className="font-semibold">{entry.title}</span>
                {entry.detail ? <span className="text-sm text-white/65">{entry.detail}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}

export function SiteSearch({ className }: { className: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={t.search.open} data-testid="site-search-open" className={className} onClick={() => setOpen(true)}>
        <Search aria-hidden="true" size={19} />
      </button>
      {open ? createPortal(<SearchDialog onClose={() => setOpen(false)} />, document.body) : null}
    </>
  );
}
