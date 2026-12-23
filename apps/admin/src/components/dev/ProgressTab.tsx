"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ConstructionUpdateInput, type ConstructionUpdate } from "@synapse/contracts";
import { api } from "@/lib/api";
import { keys, useConstructionUpdates } from "@/lib/queries";
import { useCan } from "@/lib/session";
import { apiFieldErrors, parseNumber, zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { ConfirmDelete, ImageField, useImageInput } from "../content";
import { Button, ErrorBanner, Modal, QueryBoundary, TableShell, TD, TextAreaField, TextField, TH } from "../ui";
import { EnglishFields, useEnglishText } from "../EnglishFields";

const ENGLISH_FIELDS = [
  { name: "title", label: "Título" },
  { name: "description", label: "Descripción" },
];

type EditTarget = { mode: "create" } | { mode: "edit"; entry: ConstructionUpdate };

export function ProgressTab({ developmentId }: { developmentId: string }) {
  const updates = useConstructionUpdates(developmentId);
  const canWrite = useCan("development:write");
  const [target, setTarget] = useState<EditTarget | null>(null);

  const createButton = canWrite ? (
    <Button variant="primary" onClick={() => setTarget({ mode: "create" })} data-testid="progress-create-open">
      Nuevo avance
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">Hitos de la obra con fecha, porcentaje y foto opcional; se publican como línea de tiempo.</p>
        {createButton}
      </div>
      <QueryBoundary
        query={updates}
        isEmpty={(items) => items.length === 0}
        emptyTitle="Todavía no hay avances de obra"
        emptyDescription={canWrite ? "Registra el primer hito de la obra." : undefined}
        emptyAction={createButton}
      >
        {(items) => (
          <TableShell caption="Avance de obra" testId="progress-table">
            <thead>
              <tr>
                <th className={TH}>Fecha</th>
                <th className={TH}>Avance</th>
                <th className={TH}>Título</th>
                <th className={TH}>Foto</th>
                <th className={TH}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((entry) => (
                <tr key={entry.id} data-testid="progress-row">
                  <td className={TD}>{entry.day}</td>
                  <td className={TD}>{entry.percent}%</td>
                  <td className={TD}>{entry.title}</td>
                  <td className={TD}>{entry.imageUrl ? <img src={entry.imageUrl} alt="" width={80} height={45} className="h-[45px] w-20 rounded object-cover" /> : "—"}</td>
                  <td className={TD}>
                    {canWrite ? (
                      <Button onClick={() => setTarget({ mode: "edit", entry })} aria-label={`Editar ${entry.title}`} data-testid="progress-edit">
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
      {target ? <ProgressDialog key={target.mode === "edit" ? target.entry.id : "new"} developmentId={developmentId} target={target} onClose={() => setTarget(null)} /> : null}
    </div>
  );
}

function ProgressDialog({ developmentId, target, onClose }: { developmentId: string; target: EditTarget; onClose: () => void }) {
  const queryClient = useQueryClient();
  const entry = target.mode === "edit" ? target.entry : null;
  const [day, setDay] = useState(entry?.day ?? "");
  const [percent, setPercent] = useState(String(entry?.percent ?? ""));
  const [title, setTitle] = useState(entry?.title ?? "");
  const [description, setDescription] = useState(entry?.description ?? "");
  const image = useImageInput({ required: false });
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const english = useEnglishText(entry?.translations);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: keys.constructionUpdates(developmentId) });

  const save = useMutation({
    mutationFn: async (input: ConstructionUpdateInput) => {
      const imageAssetId = await image.upload();
      const body = { ...input, ...(imageAssetId ? { imageAssetId } : {}) };
      return entry
        ? api<ConstructionUpdate>(`/admin/construction-updates/${entry.id}`, { method: "PATCH", body })
        : api<ConstructionUpdate>(`/admin/developments/${developmentId}/construction-updates`, { method: "POST", body });
    },
    onSuccess: () => {
      refresh();
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = ConstructionUpdateInput.safeParse({ day, percent: parseNumber(percent), title: title.trim(), description: description.trim(), translations: english.translations });
    const errors: FieldErrors = parsed.success ? {} : zodFieldErrors(parsed.error);
    const imageError = image.validate();
    if (imageError) errors.image = imageError;
    if (!parsed.success || Object.keys(errors).length > 0) {
      setClientErrors(errors);
      return;
    }
    setClientErrors({});
    save.mutate(parsed.data);
  };

  const errors = { ...apiFieldErrors(save.error), ...clientErrors };

  return (
    <Modal title={entry ? `Avance «${entry.title}»` : "Nuevo avance de obra"} onClose={onClose} testId="progress-dialog">
      <form onSubmit={submit} noValidate className="grid gap-3 md:grid-cols-2" data-testid="progress-form">
        <TextField label="Fecha" type="date" value={day} error={errors.day} testId="progress-field-day" onChange={(e) => setDay(e.target.value)} />
        <TextField label="Avance (%)" inputMode="numeric" value={percent} error={errors.percent} hint="Entero entre 0 y 100" testId="progress-field-percent" onChange={(e) => setPercent(e.target.value)} />
        <TextField label="Título" className="md:col-span-2" value={title} error={errors.title} testId="progress-field-title" onChange={(e) => setTitle(e.target.value)} />
        <TextAreaField label="Descripción" className="md:col-span-2" value={description} error={errors.description} testId="progress-field-description" onChange={(e) => setDescription(e.target.value)} />
        <EnglishFields fields={ENGLISH_FIELDS} {...english} errors={errors} testId="progress-field-en" />
        <div className="md:col-span-2">
          <ImageField label="Foto (opcional)" currentUrl={entry?.imageUrl ?? undefined} error={errors.image} testId="progress-field-image" {...image.fieldProps} />
        </div>
        <div className="flex flex-col gap-2 md:col-span-2">
          <ErrorBanner error={save.error} testId="progress-form-error" />
          <div>
            <Button type="submit" variant="primary" disabled={save.isPending} data-testid="progress-save">
              {save.isPending ? "Guardando…" : entry ? "Guardar cambios" : "Crear avance"}
            </Button>
          </div>
        </div>
      </form>
      {entry ? (
        <ConfirmDelete
          subject={`el avance «${entry.title}»`}
          buttonLabel="Borrar avance"
          testId="progress-delete"
          remove={() => api<void>(`/admin/construction-updates/${entry.id}`, { method: "DELETE" })}
          onDeleted={() => {
            refresh();
            onClose();
          }}
        />
      ) : null}
    </Modal>
  );
}
