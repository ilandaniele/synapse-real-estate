"use client";

import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import { useManifest } from "@/lib/query";
import { useShowroomStore } from "@/lib/store";
import { currentUnitName, whatsappLink } from "@/lib/whatsapp";

/** Floating chat button, shown only when the development has a WhatsApp number. */
export function WhatsAppButton() {
  const { data } = useManifest();
  const { t } = useI18n();
  const pathname = usePathname();
  const selectedUnitCode = useShowroomStore((s) => s.selectedUnitCode);
  const number = data?.development.whatsappNumber;
  if (!data || !number) return null;
  return (
    <a
      href={whatsappLink(number, t.whatsapp.message(data.development.name, currentUnitName(data.units, pathname, selectedUnitCode)))}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="whatsapp-button"
      aria-label={t.whatsapp.label}
      className="fixed bottom-5 right-5 z-40 inline-flex size-14 items-center justify-center rounded-full bg-[#1f8f4e] text-white shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f8f4e]"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7" fill="currentColor">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z" />
      </svg>
    </a>
  );
}
