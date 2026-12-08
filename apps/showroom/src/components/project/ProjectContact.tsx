"use client";

import Link from "next/link";
import { BTN_PRIMARY } from "@/components/UnitCard";
import { useI18n } from "@/i18n/I18nProvider";

export function ProjectContact() {
  const { t } = useI18n();
  return (
    <section data-testid="project-contact" className="my-14 flex flex-col items-start gap-4 rounded-2xl bg-[#0b1220] p-8 text-white sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-2xl font-semibold">{t.project.contactTitle}</h2>
        <p className="mt-1 text-white/75">{t.project.contactText}</p>
      </div>
      <Link href="/contacto" data-testid="project-contact-cta" className={BTN_PRIMARY}>
        {t.project.contactCta}
      </Link>
    </section>
  );
}
