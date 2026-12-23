"use client";

import { useState } from "react";
import Link from "next/link";
import type { Development } from "@synapse/contracts";
import { useDevelopments } from "@/lib/queries";
import { AutoPublish } from "@/components/dev/AutoPublish";
import { UnitsTab } from "@/components/dev/UnitsTab";
import { PageHeader, QueryBoundary } from "@/components/ui";

export default function PropertiesPage() {
  const developments = useDevelopments();
  return (
    <>
      <PageHeader
        title="Propiedades"
        description="Todas las unidades de cada proyecto: estado (disponible, reservada, vendida), precio, altas y bajas. En los proyectos publicados, los cambios salen solos en el sitio de ventas."
        actions={
          <Link href="/developments" className="rounded-md border border-line-strong px-3 py-1.5 text-sm font-medium text-ink hover:bg-syn-surface" data-testid="properties-new-project">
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
      className="rounded-lg border border-line bg-syn-base"
      data-testid={`properties-${development.slug}`}
    >
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="font-semibold">
          {development.name}
          <span className="ml-2 text-sm font-normal text-ink-muted">{development.city}</span>
        </span>
        <Link href={`/developments/${development.id}`} className="text-sm text-syn-ice underline">
          Ficha completa
        </Link>
      </summary>
      {open ? (
        <div className="flex flex-col gap-4 border-t border-line p-4">
          <UnitsTab developmentId={development.id} currency={development.currency} />
          <AutoPublish developmentId={development.id} slug={development.slug} />
        </div>
      ) : null}
    </details>
  );
}
