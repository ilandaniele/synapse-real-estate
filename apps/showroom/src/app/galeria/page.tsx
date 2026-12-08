"use client";

import { Gallery } from "@/components/Gallery";
import { ManifestGate } from "@/components/ManifestGate";
import { useI18n } from "@/i18n/I18nProvider";

export default function GalleryPage() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 lg:px-8">
      <h1 className="mb-8 text-3xl font-semibold">{t.gallery.title}</h1>
      <ManifestGate>{({ gallery }) => <Gallery items={[...gallery].sort((a, b) => a.sortOrder - b.sortOrder)} />}</ManifestGate>
    </div>
  );
}
