"use client";

import type { ConstructionUpdate } from "@synapse/contracts";
import { EmptyState } from "@synapse/ui";
import { ManifestGate } from "@/components/ManifestGate";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDay } from "@/lib/format";

function Timeline({ updates }: { updates: ConstructionUpdate[] }) {
  const { t, locale } = useI18n();
  const latest = updates[0];
  if (!latest) return <EmptyState title={t.progress.empty} description={t.common.comeBackSoon} />;

  return (
    <>
      <div className="mb-10" data-testid="progress-current">
        <p className="mb-2 font-medium">{t.progress.current(latest.percent)}</p>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={latest.percent} aria-label={t.progress.title} className="h-3 overflow-hidden rounded-full bg-gray-200">
          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${latest.percent}%` }} />
        </div>
      </div>
      <ol className="m-0 list-none border-l-2 border-gray-200 p-0" data-testid="progress-timeline">
        {updates.map((u) => (
          <li key={u.id} className="relative mb-8 pl-6 last:mb-0" data-testid="progress-entry">
            <span aria-hidden="true" className="absolute top-1.5 -left-[7px] size-3 rounded-full bg-emerald-600" />
            <p className="text-sm text-gray-600">
              <time dateTime={u.day}>{formatDay(u.day, locale)}</time> · {u.percent} %
            </p>
            <h2 className="mt-1 text-lg font-semibold">{u.title}</h2>
            {u.description ? <p className="mt-1 max-w-prose text-gray-700">{u.description}</p> : null}
            {u.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={u.imageUrl} alt={t.progress.photoAlt(u.title)} loading="lazy" className="mt-3 aspect-[16/10] w-full max-w-xl rounded-xl object-cover" />
            ) : null}
          </li>
        ))}
      </ol>
    </>
  );
}

export default function ProgressPage() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 lg:px-8">
      <h1 className="mb-8 text-3xl font-semibold">{t.progress.title}</h1>
      <ManifestGate>{({ constructionUpdates }) => <Timeline updates={constructionUpdates} />}</ManifestGate>
    </div>
  );
}
