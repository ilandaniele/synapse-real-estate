"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BuildingInput, type Building } from "@synapse/contracts";
import { api } from "@/lib/api";
import { keys, useBuildings } from "@/lib/queries";
import { useCan } from "@/lib/session";
import { apiFieldErrors, parseNumber, zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { ConfirmDelete } from "../content";
import { MarkerField, useMarkerInput } from "../MarkerField";
import { Button, ErrorBanner, Modal, QueryBoundary, TableShell, TD, TextField, TH } from "../ui";

type EditTarget = { mode: "create" } | { mode: "edit"; building: Building };

export function BuildingsTab({ developmentId }: { developmentId: string }) {
  const buildings = useBuildings(developmentId);
  const canWrite = useCan("development:write");
  const [target, setTarget] = useState<EditTarget | null>(null);

  const createButton = canWrite ? (
    <Button variant="primary" onClick={() => setTarget({ mode: "create" })} data-testid="building-create-open">
      Nuevo edificio
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">Torres o bloques con pisos. Asigna cada unidad a un edificio y a un piso desde la pestaña Unidades.</p>
        {createButton}
      </div>
      <QueryBoundary
        query={buildings}
        isEmpty={(items) => items.length === 0}
        emptyTitle="Todavía no hay edificios"
        emptyDescription={canWrite ? "Agrega el primer edificio si el desarrollo tiene departamentos por piso." : undefined}
        emptyAction={createButton}
      >
        {(items) => (
          <TableShell caption="Edificios" testId="buildings-table">
            <thead>
              <tr>
                <th className={TH}>Código</th>
                <th className={TH}>Nombre</th>
                <th className={TH}>Pisos</th>
                <th className={TH}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((building) => (
                <tr key={building.id} data-testid="building-row">
                  <td className={TD}>{building.code}</td>
                  <td className={TD}>{building.name}</td>
                  <td className={TD}>{building.floors}</td>
                  <td className={TD}>
                    {canWrite ? (
                      <Button onClick={() => setTarget({ mode: "edit", building })} aria-label={`Editar ${building.name}`} data-testid="building-edit">
                        Editar
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </QueryBoundary>
      {target ? <BuildingDialog key={target.mode === "edit" ? target.building.id : "new"} developmentId={developmentId} target={target} onClose={() => setTarget(null)} /> : null}
    </div>
  );
}

function BuildingDialog({ developmentId, target, onClose }: { developmentId: string; target: EditTarget; onClose: () => void }) {
  const queryClient = useQueryClient();
  const building = target.mode === "edit" ? target.building : null;
  const [code, setCode] = useState(building?.code ?? "");
  const [name, setName] = useState(building?.name ?? "");
  const [floors, setFloors] = useState(String(building?.floors ?? 1));
  const marker = useMarkerInput(building?.markerPosition);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: keys.buildings(developmentId) });
    void queryClient.invalidateQueries({ queryKey: keys.units(developmentId) });
  };

  const save = useMutation({
    mutationFn: (body: BuildingInput) =>
      building
        ? api<Building>(`/admin/buildings/${building.id}`, { method: "PATCH", body })
        : api<Building>(`/admin/developments/${developmentId}/buildings`, { method: "POST", body }),
    onSuccess: () => {
      refresh();
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = BuildingInput.safeParse({ code: code.trim(), name: name.trim(), floors: parseNumber(floors), markerPosition: marker.parsed });
    if (!parsed.success) {
      setClientErrors(zodFieldErrors(parsed.error));
      return;
    }
    setClientErrors({});
    save.mutate(parsed.data);
  };

  const errors = { ...apiFieldErrors(save.error), ...clientErrors };

  return (
    <Modal title={building ? `Edificio «${building.name}»` : "Nuevo edificio"} onClose={onClose} testId="building-dialog">
      <form onSubmit={submit} noValidate className="grid gap-3 md:grid-cols-3" data-testid="building-form">
        <TextField label="Código" value={code} error={errors.code} testId="building-field-code" onChange={(e) => setCode(e.target.value)} />
        <TextField label="Nombre" value={name} error={errors.name} testId="building-field-name" onChange={(e) => setName(e.target.value)} />
        <TextField label="Pisos" inputMode="numeric" value={floors} error={errors.floors} hint="Planta baja incluida" testId="building-field-floors" onChange={(e) => setFloors(e.target.value)} />
        <MarkerField legend="Torre en el masterplan (opcional)" values={marker.values} setValues={marker.setValues} errors={errors} testId="building-field-marker" developmentId={developmentId} />
        <div className="flex flex-col gap-2 md:col-span-3">
          <ErrorBanner error={save.error} testId="building-form-error" />
          <div>
            <Button type="submit" variant="primary" disabled={save.isPending} data-testid="building-save">
              {save.isPending ? "Guardando…" : building ? "Guardar cambios" : "Crear edificio"}
            </Button>
          </div>
        </div>
      </form>
      {building ? (
        <ConfirmDelete
          subject={`el edificio «${building.name}» (sus unidades quedan sin edificio ni piso)`}
          buttonLabel="Borrar edificio"
          testId="building-delete"
          remove={() => api<void>(`/admin/buildings/${building.id}`, { method: "DELETE" })}
          onDeleted={() => {
            refresh();
            onClose();
          }}
        />
      ) : null}
    </Modal>
  );
}
