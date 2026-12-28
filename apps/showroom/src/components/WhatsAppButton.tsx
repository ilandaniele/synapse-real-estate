"use client";

import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import { usePortfolio } from "@/lib/portfolio";
import { useManifest } from "@/lib/query";
import { useShowroomStore } from "@/lib/store";
import { currentUnitName, isProjectPath, whatsappLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./WhatsAppIcon";

/** Floating chat button: about the project on its pages, about the company elsewhere; hidden without a number. */
export function WhatsAppButton() {
  const { data: manifest } = useManifest();
  const { data: portfolio } = usePortfolio();
  const { t } = useI18n();
  const pathname = usePathname();
  const selectedUnitCode = useShowroomStore((s) => s.selectedUnitCode);
  const project = isProjectPath(pathname) ? manifest : undefined;
  const organization = portfolio?.organization;
  const number = project?.development.whatsappNumber ?? organization?.whatsappNumber;
  const subject = project?.development.name ?? organization?.name;
  if (!number || !subject) return null;
  const compact = pathname === "/masterplan" ? "max-md:bottom-3 max-md:right-3 max-md:size-11" : "";
  return (
    <a
      href={whatsappLink(number, t.whatsapp.message(subject, project ? currentUnitName(project.units, pathname, selectedUnitCode) : undefined))}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="whatsapp-button"
      aria-label={t.whatsapp.label}
      className={`fixed bottom-5 right-5 z-40 inline-flex size-14 items-center justify-center rounded-full bg-[#1f8f4e] text-white shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f8f4e] ${compact}`}
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
