"use client";

import { useEffect, useRef, useState } from "react";
import type { Development } from "@synapse/contracts";
import { ErrorState, Spinner } from "@synapse/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { loadMaps3d, maps3dCenter } from "@/lib/google-maps";

const RANGE_METERS = "1500";
const TILT_DEGREES = "67";

type Status = "loading" | "ready" | "error";

/** Google Photorealistic 3D view around the development. Only rendered when a Maps API key is configured. */
export function Photoreal3D({ development, apiKey }: { development: Development; apiKey: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);
  const { t } = useI18n();
  const { lat, lng } = development;

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    loadMaps3d(apiKey).then(
      () => {
        const container = containerRef.current;
        if (cancelled || !container) return;
        const map = document.createElement("gmp-map-3d");
        map.setAttribute("center", maps3dCenter({ lat, lng }));
        map.setAttribute("range", RANGE_METERS);
        map.setAttribute("tilt", TILT_DEGREES);
        map.setAttribute("mode", "hybrid");
        map.style.cssText = "display:block;width:100%;height:100%;";
        container.replaceChildren(map);
        setStatus("ready");
      },
      () => {
        if (!cancelled) setStatus("error");
      },
    );
    return () => {
      cancelled = true;
      containerRef.current?.replaceChildren();
    };
  }, [apiKey, lat, lng, attempt]);

  return (
    <div className="absolute inset-0 z-20 bg-slate-900" data-testid="photoreal-3d" data-status={status}>
      <div ref={containerRef} className="h-full w-full" aria-label={t.location.photoreal} />
      {status === "loading" ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white">
          <Spinner label={t.location.loadingMap} />
        </div>
      ) : null}
      {status === "error" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100/95 text-slate-800">
          <ErrorState message={t.location.photorealError} retryLabel={t.common.retry} onRetry={() => setAttempt((n) => n + 1)} />
        </div>
      ) : null}
    </div>
  );
}
