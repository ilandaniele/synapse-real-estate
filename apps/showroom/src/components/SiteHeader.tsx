"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { LocaleSwitch } from "@/i18n/LocaleSwitch";
import { usePortfolio } from "@/lib/portfolio";
import { SiteSearch } from "./SiteSearch";

const NAV = [
  { slug: "inicio", href: "/" },
  { slug: "proyectos", href: "/proyectos" },
  { slug: "contacto", href: "/contacto" },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { data } = usePortfolio();
  const { t } = useI18n();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!data) return;
    const slug = NAV.find((n) => isActive(pathname, n.href) && n.href !== "/")?.slug;
    document.title = slug ? `${t.header.nav[slug]} · ${data.organization.name}` : data.organization.name;
  }, [data, pathname, t]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const name = data?.organization.name ?? t.header.fallbackName;
  const logoUrl = data?.organization.logoUrl;
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-slate-200 bg-white/95 text-slate-900 backdrop-blur">
      <div className="mx-auto flex h-full max-w-[1920px] items-center justify-between gap-4 px-4 lg:px-10">
        <Link href="/" className="flex min-h-11 min-w-0 items-center rounded-md" data-testid="site-name">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={name} data-testid="site-logo" className="h-10 w-auto max-w-[52vw] object-contain sm:h-11" />
          ) : (
            <span className="truncate text-sm font-semibold tracking-[0.16em] uppercase">{name}</span>
          )}
        </Link>

        <div className="flex shrink-0 items-center gap-1">
          <nav
            id="site-nav"
            aria-label={t.header.mainNav}
            className={
              open
                ? "absolute inset-x-0 top-16 flex flex-col gap-1 border-b border-slate-200 bg-white p-3 shadow-lg md:static md:flex-row md:border-0 md:p-0 md:shadow-none"
                : "hidden md:flex md:items-center md:gap-1"
            }
          >
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.slug}
                  href={item.href}
                  data-testid={`nav-${item.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center px-3 text-xs font-semibold tracking-[0.16em] uppercase underline-offset-[6px] transition-colors ${
                    active ? "text-slate-950 underline decoration-accent decoration-2" : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  {t.header.nav[item.slug]}
                </Link>
              );
            })}
          </nav>
          <SiteSearch className="inline-flex size-11 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 active:scale-[0.97]" />
          <LocaleSwitch />
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-md text-slate-800 md:hidden"
            aria-expanded={open}
            aria-controls="site-nav"
            aria-label={open ? t.header.closeMenu : t.header.openMenu}
            data-testid="nav-toggle"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
