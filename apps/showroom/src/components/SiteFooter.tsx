"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { VENDOR_CONTACT_URL } from "@/lib/config";
import { usePortfolio } from "@/lib/portfolio";
import { whatsappLink } from "@/lib/whatsapp";

const LINK = "inline-flex min-h-11 items-center text-white/80 underline-offset-4 transition-colors hover:text-white hover:underline";

function VendorBand() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="vendor-title" className="border-t border-white/10 bg-black/25" data-testid="vendor-band">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-4 py-10 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-accent uppercase">{t.footer.vendor.eyebrow}</p>
          <h2 id="vendor-title" className="mt-2 text-xl font-semibold">
            {t.footer.vendor.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-pretty text-white/75">{t.footer.vendor.text}</p>
        </div>
        {VENDOR_CONTACT_URL ? (
          <a
            href={VENDOR_CONTACT_URL}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-white/40 px-5 text-sm font-semibold transition-colors hover:bg-white/10 active:scale-[0.97]"
            data-testid="vendor-cta"
          >
            {t.footer.vendor.cta}
          </a>
        ) : null}
      </div>
    </section>
  );
}

export function SiteFooter() {
  const { t } = useI18n();
  const { data } = usePortfolio();
  const organization = data?.organization;

  return (
    <footer className="bg-brand text-white" data-buyer-only data-testid="site-footer">
      {organization ? (
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-12 sm:grid-cols-[2fr_1fr] lg:px-8">
          <div>
            {organization.logoUrl ? (
              <div className="w-fit rounded-xl bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={organization.logoUrl} alt={organization.name} loading="lazy" className="h-12 w-auto object-contain" />
              </div>
            ) : (
              <p className="text-xl font-semibold">{organization.name}</p>
            )}
            {organization.tagline ? <p className="mt-4 max-w-md text-sm text-white/75">{organization.tagline}</p> : null}
          </div>
          <nav aria-label={t.footer.nav}>
            <ul className="m-0 flex list-none flex-col p-0 text-sm">
              <li>
                <Link href="/" className={LINK}>
                  {t.header.nav.inicio}
                </Link>
              </li>
              <li>
                <Link href="/proyectos" className={LINK}>
                  {t.header.nav.proyectos}
                </Link>
              </li>
              <li>
                <Link href="/contacto" className={LINK}>
                  {t.header.nav.contacto}
                </Link>
              </li>
              {organization.whatsappNumber ? (
                <li>
                  <a href={whatsappLink(organization.whatsappNumber, t.whatsapp.message(organization.name))} target="_blank" rel="noopener noreferrer" className={LINK}>
                    {t.footer.whatsapp}
                  </a>
                </li>
              ) : null}
              <li>
                <Link href="/privacidad" className={LINK}>
                  {t.footer.privacy}
                </Link>
              </li>
              <li>
                <Link href="/cuenta" className={LINK} data-testid="nav-account">
                  {t.account.headerLink}
                </Link>
              </li>
            </ul>
          </nav>
          <p className="text-xs text-white/60 sm:col-span-2">{t.footer.rights(new Date().getFullYear(), organization.name)}</p>
        </div>
      ) : null}
      <VendorBand />
    </footer>
  );
}
