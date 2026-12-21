"use client";

import { useState } from "react";
import Link from "next/link";
import type { Development } from "@synapse/contracts";
import { useDevelopments } from "@/lib/queries";
import { useCan } from "@/lib/session";
import { UnitsTab } from "@/components/dev/UnitsTab";
import { usePublish } from "@/components/dev/usePublish";
import { Button, ErrorBanner, PageHeader, QueryBoundary } from "@/components/ui";

export default function PropertiesPage() {
  const developments = useDevelopments();
  return (
    <>
      <PageHeader
        title="Propiedades"
        description="Todas las unidades de cada proyecto: estado (disponible, reservada, vendida), precio, altas y bajas. Los cambios se ven en el sitio de ventas al publicar."
        actions={
          <Link href="/developments" className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-50" data-testid="properties-new-project">
            Agregar proyecto
          </Link>
        }
      />
      <QueryBoundary query={developments} isEmpty={(items) => items.length === 0} emptyTitle="Todavía no hay proyectos" emptyDescription="Creá un proyecto para cargarle propiedades.">
        {(items) => (
          <div className="flex flex-col gap-3" data-testid="properties-list">
            {items.map((development, index) => (
              <DevelopmentProperties key={development.id} development={development} initiallyOpen={index === 0} />
            ))}
          </div>
        )}
      </QueryBoundary>
    </>
  );
}

function DevelopmentProperties({ development, initiallyOpen }: { development: Development; initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="rounded-lg border border-gray-200 bg-white"
      data-testid={`properties-${development.slug}`}
    >
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="font-semibold">
          {development.name}
          <span className="ml-2 text-sm font-normal text-gray-600">{development.city}</span>
        </span>
        <Link href={`/developments/${development.id}`} className="text-sm text-blue-700 underline">
          Ficha completa
        </Link>
      </summary>
      {open ? (
        <div className="flex flex-col gap-4 border-t border-gray-200 p-4">
          <UnitsTab developmentId={development.id} currency={development.currency} />
          <PublishChanges developmentId={development.id} slug={development.slug} />
        </div>
      ) : null}
    </details>
  );
}

function PublishChanges({ developmentId, slug }: { developmentId: string; slug: string }) {
  const canPublish = useCan("development:publish");
  const publish = usePublish(developmentId);
  if (!canPublish) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3">
      <Button variant="primary" disabled={publish.isPending} onClick={() => publish.mutate()} data-testid={`properties-publish-${slug}`}>
        {publish.isPending ? "Publicando…" : "Publicar cambios en el sitio"}
      </Button>
      {publish.isSuccess ? (
        <span role="status" className="text-sm text-green-800" data-testid={`properties-published-${slug}`}>
          Publicado (versión {publish.data.version}).
        </span>
      ) : null}
      <ErrorBanner error={publish.error} />
    </div>
  );
}
