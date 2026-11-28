"use client";

import { X } from "lucide-react";
import type { Amenity } from "@synapse/contracts";
import { useI18n } from "@/i18n/I18nProvider";

/** Floating summary of a shared space picked on the masterplan. */
export function AmenityCard({ amenity, onClose }: { amenity: Amenity; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <section
      data-testid="masterplan-amenity-card"
      aria-label={amenity.name}
      className="overflow-hidden rounded-xl border border-white/15 bg-[#0b1220]/90 text-white shadow-2xl backdrop-blur"
    >
      {amenity.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={amenity.imageUrl} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
      ) : null}
      <div className="flex items-start justify-between gap-3 p-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-white/60">{t.areas.amenities}</p>
          <h2 className="text-xl font-semibold">{amenity.name}</h2>
          {amenity.description ? <p className="mt-1 text-sm text-white/80">{amenity.description}</p> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          data-testid="masterplan-amenity-card-close"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-white/20 hover:bg-white/10"
        >
          <X aria-hidden="true" size={18} />
        </button>
      </div>
    </section>
  );
}
