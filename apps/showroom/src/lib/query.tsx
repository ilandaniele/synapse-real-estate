"use client";

import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { DevelopmentManifest } from "@synapse/contracts";
import { useI18n } from "@/i18n/I18nProvider";
import { getActiveDevelopment, setActiveDevelopment, useActiveDevelopment } from "./active-development";
import { DEVELOPMENT_SLUG } from "./config";
import { fetchManifest, localizeManifest, ManifestError } from "./manifest";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Asks the API for the manifest now, skipping the browser's cached copy. */
export function useRefreshManifest() {
  const queryClient = useQueryClient();
  const slug = useActiveDevelopment();
  return useCallback(
    () => queryClient.prefetchQuery({ queryKey: ["manifest", slug], queryFn: ({ signal }) => fetchManifest(slug, signal, "no-cache") }),
    [queryClient, slug],
  );
}

/** Republished manifests show up on focus and every 30 s (the API caches for 30 s). Text comes in the visitor's locale. */
export function useManifest() {
  const { locale } = useI18n();
  const slug = useActiveDevelopment();
  const select = useCallback((manifest: DevelopmentManifest) => localizeManifest(manifest, locale), [locale]);
  const query = useQuery<DevelopmentManifest, Error>({
    queryKey: ["manifest", slug],
    queryFn: ({ signal }) => fetchManifest(slug, signal),
    select,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
  const unpublishedChoice = slug !== DEVELOPMENT_SLUG && query.error instanceof ManifestError && query.error.reason === "notPublished";
  useEffect(() => {
    if (unpublishedChoice && getActiveDevelopment() === slug) setActiveDevelopment(DEVELOPMENT_SLUG);
  }, [unpublishedChoice, slug]);
  return query;
}
