"use client";

import type { ReactNode } from "react";
import type { DevelopmentManifest } from "@synapse/contracts";
import { ErrorState, Spinner } from "@synapse/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { useDevelopmentFromUrl } from "@/lib/active-development";
import { ManifestError } from "@/lib/manifest";
import { useManifest } from "@/lib/query";

type ManifestChildren = { children: (manifest: DevelopmentManifest) => ReactNode };

/** Applies `?proyecto=` first, then resolves the published manifest with loading / error (with retry) states. */
export function ManifestGate({ children }: ManifestChildren) {
  if (!useDevelopmentFromUrl()) return <PageLoading />;
  return <PublishedManifest>{children}</PublishedManifest>;
}

function PublishedManifest({ children }: ManifestChildren) {
  const { data, error, isPending, refetch, isFetching } = useManifest();
  const { t } = useI18n();

  if (data) return <>{children(data)}</>;

  if (isPending || (isFetching && !error)) return <PageLoading />;

  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md items-center justify-center text-slate-800">
      <ErrorState message={error instanceof ManifestError ? t.manifest.errors[error.reason] : t.manifest.error} retryLabel={t.common.retry} onRetry={() => void refetch()} />
    </div>
  );
}

/** Also shown while a unit missing from the active development is looked up in the others. */
export function PageLoading() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-slate-600" data-testid="page-loading">
      <Spinner label={t.common.loading} />
      <p className="text-sm">{t.manifest.loading}</p>
    </div>
  );
}
