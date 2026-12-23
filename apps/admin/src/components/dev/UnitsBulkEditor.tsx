"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UnitBulkPatch, type Unit, type UnitBulkRow } from "@synapse/contracts";
import { canTransition, floorLabel, STATUS_META, UNIT_STATUSES, type UnitStatus } from "@synapse/domain";
import { api } from "@/lib/api";
import { keys, useBuildings } from "@/lib/queries";
import { zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { Button, ErrorBanner, TableShell, TD, TH } from "../ui";

type Draft = { status: UnitStatus; price: string; priceVisible: boolean; floorLevel: number | null };

const draftOf = (unit: Unit): Draft => ({ status: unit.status, price: unit.price ?? "", priceVisible: unit.priceVisible, floorLevel: unit.floorLevel });

function changedRows(units: readonly Unit[], drafts: Record<string, Draft>): UnitBulkRow[] {
  return units.flatMap((unit) => {
    const draft = drafts[unit.id];
    if (!draft) return [];
    const row: UnitBulkRow = { id: unit.id };
    if (draft.status !== unit.status) row.status = draft.status;
    if (draft.price.trim() !== (unit.price ?? "")) row.price = draft.price.trim();
    if (draft.priceVisible !== unit.priceVisible) row.priceVisible = draft.priceVisible;
    if (draft.floorLevel !== null && draft.floorLevel !== unit.floorLevel) row.floorLevel = draft.floorLevel;
    return Object.keys(row).length > 1 ? [row] : [];
  });
}

/** Spreadsheet-like editing of status, price, price visibility and floor; saves every changed row in one request. */
export function UnitsBulkEditor({ developmentId, units, onDone }: { developmentId: string; units: readonly Unit[]; onDone: () => void }) {
  const queryClient = useQueryClient();
  const floorsByBuilding = new Map((useBuildings(developmentId).data ?? []).map((b) => [b.id, b.floors]));
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => Object.fromEntries(units.map((u) => [u.id, draftOf(u)])));
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const rows = changedRows(units, drafts);

  const save = useMutation({
    mutationFn: (body: UnitBulkPatch) => api<Unit[]>(`/admin/developments/${developmentId}/units`, { method: "PATCH", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.units(developmentId) });
      void queryClient.invalidateQueries({ queryKey: keys.dashboard });
      onDone();
    },
  });

  const update = (id: string, patch: Partial<Draft>) => setDrafts((all) => ({ ...all, [id]: { ...all[id]!, ...patch } }));

  const submit = () => {
    const parsed = UnitBulkPatch.safeParse({ units: rows });
    if (!parsed.success) {
      setClientErrors(zodFieldErrors(parsed.error));
      return;
    }
    setClientErrors({});
    save.mutate(parsed.data);
  };

  const priceError = (id: string) => clientErrors[`units.${rows.findIndex((r) => r.id === id)}.price`];

  return (
    <div className="flex flex-col gap-3" data-testid="units-bulk-editor">
      <TableShell caption="Edición masiva de unidades" testId="units-bulk-table">
        <thead>
          <tr>
            <th className={TH}>Código</th>
            <th className={TH}>Estado</th>
            <th className={TH}>Precio</th>
            <th className={TH}>Precio visible</th>
            <th className={TH}>Piso</th>
          </tr>
        </thead>
        <tbody>
          {units.map((unit) => {
            const draft = drafts[unit.id]!;
            const error = priceError(unit.id);
            return (
              <tr key={unit.id} data-testid={`bulk-row-${unit.code}`}>
                <td className={TD}>
                  <strong>{unit.code}</strong>
                </td>
                <td className={TD}>
                  <select
                    aria-label={`Estado de ${unit.code}`}
                    className="rounded border border-line-strong px-2 py-1"
                    value={draft.status}
                    data-testid={`bulk-status-${unit.code}`}
                    onChange={(e) => update(unit.id, { status: e.target.value as UnitStatus })}
                  >
                    {UNIT_STATUSES.filter((s) => canTransition(unit.status, s)).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={TD}>
                  <input
                    aria-label={`Precio de ${unit.code}`}
                    aria-invalid={error ? true : undefined}
                    title={error}
                    inputMode="decimal"
                    className={`w-36 rounded border px-2 py-1 ${error ? "border-danger" : "border-line-strong"}`}
                    value={draft.price}
                    data-testid={`bulk-price-${unit.code}`}
                    onChange={(e) => update(unit.id, { price: e.target.value })}
                  />
                </td>
                <td className={TD}>
                  <input
                    type="checkbox"
                    aria-label={`Precio visible de ${unit.code}`}
                    checked={draft.priceVisible}
                    data-testid={`bulk-visible-${unit.code}`}
                    onChange={(e) => update(unit.id, { priceVisible: e.target.checked })}
                  />
                </td>
                <td className={TD}>
                  {unit.buildingId && draft.floorLevel !== null ? (
                    <select
                      aria-label={`Piso de ${unit.code}`}
                      className="rounded border border-line-strong px-2 py-1"
                      value={draft.floorLevel}
                      data-testid={`bulk-floor-${unit.code}`}
                      onChange={(e) => update(unit.id, { floorLevel: Number(e.target.value) })}
                    >
                      {Array.from({ length: floorsByBuilding.get(unit.buildingId) ?? draft.floorLevel + 1 }, (_, level) => (
                        <option key={level} value={level}>
                          {floorLabel(level, "es")}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-ink-muted">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableShell>
      <ErrorBanner error={save.error} testId="units-bulk-error" />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={rows.length === 0 || save.isPending} onClick={submit} data-testid="units-bulk-save">
          {save.isPending ? "Guardando…" : `Guardar ${rows.length} ${rows.length === 1 ? "cambio" : "cambios"}`}
        </Button>
        <Button onClick={onDone} data-testid="units-bulk-cancel">
          Cancelar
        </Button>
      </div>
    </div>
  );
}
