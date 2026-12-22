"use client";

import { useEffect, useRef } from "react";
import { usePublications, useUnits } from "@/lib/queries";
import { useCan } from "@/lib/session";
import { Button, ErrorBanner } from "../ui";
import { usePublish } from "./usePublish";

/** Republishes an already published development whenever its units change, and tells the user where that stands. */
export function AutoPublish({ developmentId, slug }: { developmentId: string; slug: string }) {
  const canPublish = useCan("development:publish");
  const units = useUnits(developmentId).data;
  const publications = usePublications(developmentId).data;
  const { mutate, ...publish } = usePublish(developmentId);
  const lastSeen = useRef(units);
  const isPublished = publications && publications.length > 0;

  useEffect(() => {
    if (!units || isPublished === undefined || lastSeen.current === units) return;
    const changed = lastSeen.current !== undefined;
    lastSeen.current = units;
    if (changed && canPublish && isPublished) mutate();
  }, [units, canPublish, isPublished, mutate]);

  if (!canPublish) {
    return <p className="border-t border-gray-100 pt-3 text-sm text-gray-600">Tus cambios se verán en el sitio cuando alguien con permiso de publicación los publique.</p>;
  }
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3 text-sm" role="status" data-testid={`auto-publish-${slug}`}>
      {publish.isPending ? (
        <span className="text-gray-700">Publicando en el sitio…</span>
      ) : publish.isError ? (
        <>
          <ErrorBanner error={publish.error} />
          <Button onClick={() => mutate()} data-testid={`auto-publish-retry-${slug}`}>
            Reintentar publicación
          </Button>
        </>
      ) : publish.isSuccess ? (
        <span className="text-green-800" data-testid={`auto-published-${slug}`}>
          Cambios publicados en el sitio (versión {publish.data.version}).
        </span>
      ) : isPublished === false ? (
        <>
          <span className="text-gray-600">Este proyecto todavía no está en el sitio. Cuando lo publiques, los cambios de unidades se van a publicar solos.</span>
          <Button onClick={() => mutate()} data-testid={`auto-publish-first-${slug}`}>
            Publicar proyecto
          </Button>
        </>
      ) : (
        <span className="text-gray-600">Los cambios de unidades se publican solos en el sitio, junto con todo lo demás que esté guardado en el proyecto.</span>
      )}
    </div>
  );
}
