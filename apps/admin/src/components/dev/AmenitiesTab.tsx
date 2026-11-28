"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AmenityInput, type Amenity } from "@synapse/contracts";
import { api } from "@/lib/api";
import { keys, useAmenities } from "@/lib/queries";
import { useCan } from "@/lib/session";
import { apiFieldErrors, parseNumber, zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { ConfirmDelete, ImageField, useImageInput } from "../content";
import { Button, ErrorBanner, Modal, QueryBoundary, TableShell, TD, TextAreaField, TextField, TH } from "../ui";
import { EnglishFields, useEnglishText } from "../EnglishFields";

const ENGLISH_FIELDS = [
  { name: "name", label: "Nombre" },
  { name: "description", label: "Descripción" },
];

type EditTarget = { mode: "create" } | { mode: "edit"; amenity: Amenity };

export function AmenitiesTab({ developmentId }: { developmentId: string }) {
  const amenities = useAmenities(developmentId);
  const canWrite = useCan("development:write");
  const [target, setTarget] = useState<EditTarget | null>(null);

  const createButton = canWrite ? (
    <Button variant="primary" onClick={() => setTarget({ mode: "create" })} data-testid="amenity-create-open">
      Nuevo amenity
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">Espacios y servicios comunes del desarrollo, con render opcional; se publican en «Áreas».</p>
        {createButton}
      </div>
      <QueryBoundary
        query={amenities}
        isEmpty={(items) => items.length === 0}
        emptyTitle="Todavía no hay amenities"
        emptyDescription={canWrite ? "Agrega el primer espacio común." : undefined}
        emptyAction={createButton}
      >
        {(items) => (
          <TableShell caption="Amenities" testId="amenities-table">
            <thead>
              <tr>
                <th className={TH}>Orden</th>
                <th className={TH}>Nombre</th>
                <th className={TH}>Render</th>
                <th className={TH}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((amenity) => (
                <tr key={amenity.id} data-testid="amenity-row">
                  <td className={TD}>{amenity.sortOrder}</td>
                  <td className={TD}>{amenity.name}</td>
                  <td className={TD}>{amenity.imageUrl ? <img src={amenity.imageUrl} alt="" width={80} height={45} className="h-[45px] w-20 rounded object-cover" /> : "—"}</td>
                  <td className={TD}>
                    {canWrite ? (
                      <Button onClick={() => setTarget({ mode: "edit", amenity })} aria-label={`Editar ${amenity.name}`} data-testid="amenity-edit">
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
      {target ? <AmenityDialog key={target.mode === "edit" ? target.amenity.id : "new"} developmentId={developmentId} target={target} onClose={() => setTarget(null)} /> : null}
    </div>
  );
}

const MARKER_AXES = ["X", "Y", "Z"] as const;

function parseMarker(values: string[]): number[] | null {
  return values.every((v) => v.trim() === "") ? null : values.map(parseNumber);
}

function AmenityDialog({ developmentId, target, onClose }: { developmentId: string; target: EditTarget; onClose: () => void }) {
  const queryClient = useQueryClient();
  const amenity = target.mode === "edit" ? target.amenity : null;
  const [name, setName] = useState(amenity?.name ?? "");
  const [description, setDescription] = useState(amenity?.description ?? "");
  const [sortOrder, setSortOrder] = useState(String(amenity?.sortOrder ?? 0));
  const [marker, setMarker] = useState<string[]>(amenity?.markerPosition?.map(String) ?? ["", "", ""]);
  const image = useImageInput({ required: false });
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const english = useEnglishText(amenity?.translations);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: keys.amenities(developmentId) });

  const save = useMutation({
    mutationFn: async (input: AmenityInput) => {
      const imageAssetId = await image.upload();
      const body = { ...input, ...(imageAssetId ? { imageAssetId } : {}) };
      return amenity
        ? api<Amenity>(`/admin/amenities/${amenity.id}`, { method: "PATCH", body })
        : api<Amenity>(`/admin/developments/${developmentId}/amenities`, { method: "POST", body });
    },
    onSuccess: () => {
      refresh();
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = AmenityInput.safeParse({ name: name.trim(), description: description.trim(), sortOrder: parseNumber(sortOrder), markerPosition: parseMarker(marker), translations: english.translations });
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
  const markerError = Object.entries(errors).find(([key]) => key.startsWith("markerPosition"))?.[1];

  return (
    <Modal title={amenity ? `Amenity «${amenity.name}»` : "Nuevo amenity"} onClose={onClose} testId="amenity-dialog">
      <form onSubmit={submit} noValidate className="grid gap-3 md:grid-cols-2" data-testid="amenity-form">
        <TextField label="Nombre" value={name} error={errors.name} testId="amenity-field-name" onChange={(e) => setName(e.target.value)} />
        <TextField label="Orden" inputMode="numeric" value={sortOrder} error={errors.sortOrder} hint="Los menores se muestran primero" testId="amenity-field-order" onChange={(e) => setSortOrder(e.target.value)} />
        <TextAreaField label="Descripción" className="md:col-span-2" value={description} error={errors.description} testId="amenity-field-description" onChange={(e) => setDescription(e.target.value)} />
        <fieldset className="md:col-span-2" data-testid="amenity-field-marker">
          <legend className="text-sm font-medium text-slate-800">Etiqueta en el masterplan (opcional)</legend>
          <div className="mt-1 grid grid-cols-3 gap-3">
            {MARKER_AXES.map((axis, i) => (
              <TextField
                key={axis}
                label={axis}
                inputMode="decimal"
                value={marker[i]}
                testId={`amenity-field-marker-${axis.toLowerCase()}`}
                onChange={(e) => setMarker(marker.map((v, j) => (j === i ? e.target.value : v)))}
              />
            ))}
          </div>
          <p className={`mt-1 text-xs ${markerError ? "text-red-700" : "text-slate-600"}`}>
            {markerError ?? "Coordenadas del modelo 3D en metros (Y es la altura). Dejá los tres vacíos para no mostrar etiqueta."}
          </p>
        </fieldset>
        <EnglishFields fields={ENGLISH_FIELDS} {...english} errors={errors} testId="amenity-field-en" />
        <div className="md:col-span-2">
          <ImageField label="Render (opcional)" currentUrl={amenity?.imageUrl ?? undefined} error={errors.image} testId="amenity-field-image" {...image.fieldProps} />
        </div>
        <div className="flex flex-col gap-2 md:col-span-2">
          <ErrorBanner error={save.error} testId="amenity-form-error" />
          <div>
            <Button type="submit" variant="primary" disabled={save.isPending} data-testid="amenity-save">
              {save.isPending ? "Guardando…" : amenity ? "Guardar cambios" : "Crear amenity"}
            </Button>
          </div>
        </div>
      </form>
      {amenity ? (
        <ConfirmDelete
          subject={`el amenity «${amenity.name}»`}
          buttonLabel="Borrar amenity"
          testId="amenity-delete"
          remove={() => api<void>(`/admin/amenities/${amenity.id}`, { method: "DELETE" })}
          onDeleted={() => {
            refresh();
            onClose();
          }}
        />
      ) : null}
    </Modal>
  );
}
