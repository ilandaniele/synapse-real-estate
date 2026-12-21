"use client";

import { useState } from "react";
import { useDevelopments, useGroupLeads, useLeadSummary, type LeadGroup } from "@/lib/queries";
import { formatDateTime, LEAD_KIND_LABELS } from "@/lib/format";
import { PageHeader, QueryBoundary } from "@/components/ui";

type DevelopmentGroups = { developmentId: string; name: string; total: number; groups: LeadGroup[] };

function byDevelopment(groups: readonly LeadGroup[], names: ReadonlyMap<string, string>): DevelopmentGroups[] {
  const result = new Map<string, DevelopmentGroups>();
  for (const group of groups) {
    const entry = result.get(group.developmentId) ?? { developmentId: group.developmentId, name: names.get(group.developmentId) ?? "Proyecto", total: 0, groups: [] };
    entry.total += group.total;
    entry.groups.push(group);
    result.set(group.developmentId, entry);
  }
  return [...result.values()];
}

export default function MessagesPage() {
  const summary = useLeadSummary();
  const developments = useDevelopments();
  const names = new Map((developments.data ?? []).map((d) => [d.id, d.name]));
  return (
    <>
      <PageHeader title="Mensajes" description="Consultas recibidas desde el sitio de ventas, agrupadas por proyecto y por propiedad." />
      <QueryBoundary query={summary} isEmpty={(items) => items.length === 0} emptyTitle="Todavía no hay mensajes" emptyDescription="Aparecen acá cuando alguien escribe desde el sitio de ventas.">
        {(groups) => (
          <div className="flex flex-col gap-4" data-testid="messages-list">
            {byDevelopment(groups, names).map((development) => (
              <section key={development.developmentId} className="rounded-lg border border-gray-200 bg-white" data-testid="messages-development">
                <h2 className="flex items-center justify-between border-b border-gray-200 px-4 py-3 font-semibold">
                  {development.name}
                  <span className="text-sm font-normal text-gray-600">{development.total} {development.total === 1 ? "mensaje" : "mensajes"}</span>
                </h2>
                <ul>
                  {development.groups.map((group) => (
                    <MessageGroup key={group.unitId ?? "general"} group={group} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </QueryBoundary>
    </>
  );
}

function MessageGroup({ group }: { group: LeadGroup }) {
  const [open, setOpen] = useState(false);
  const label = group.unitCode ? `Unidad ${group.unitCode}` : "Consultas generales del proyecto";
  return (
    <li className="border-b border-gray-100 last:border-b-0">
      <details onToggle={(e) => setOpen(e.currentTarget.open)} data-testid={`messages-group-${group.unitCode ?? "general"}`}>
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm hover:bg-gray-50">
          <span className="font-medium">{label}</span>
          <span className="text-gray-600">
            {group.total} · último {formatDateTime(group.lastAt)}
          </span>
        </summary>
        {open ? <GroupMessages developmentId={group.developmentId} unitId={group.unitId} /> : null}
      </details>
    </li>
  );
}

function GroupMessages({ developmentId, unitId }: { developmentId: string; unitId: string | null }) {
  const leads = useGroupLeads(developmentId, unitId);
  return (
    <div className="px-4 pb-3">
      <QueryBoundary query={leads}>
        {(page) => (
          <ol className="flex flex-col gap-2">
            {page.items.map((lead) => (
              <li key={lead.id} className="rounded-md bg-gray-50 p-3 text-sm" data-testid="message-item">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{lead.name}</strong>
                  <span className="text-gray-600">
                    {LEAD_KIND_LABELS[lead.kind]} · {formatDateTime(lead.createdAt)}
                  </span>
                </div>
                <div className="text-gray-700">
                  <a href={`mailto:${lead.email}`} className="text-blue-700 underline">
                    {lead.email}
                  </a>
                  {lead.phone ? ` · ${lead.phone}` : null}
                </div>
                {lead.message ? <p className="mt-1 whitespace-pre-wrap">{lead.message}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </QueryBoundary>
    </div>
  );
}
