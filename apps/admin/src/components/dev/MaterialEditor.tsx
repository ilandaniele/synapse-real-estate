"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  hasColors,
  loadMaskedPanorama,
  MATERIAL_NAMES,
  PanoramaViewer,
  SWATCHES,
  useRepaintedPanorama,
  visibleParts,
  type PanoView,
  type Part,
  type PartColors,
} from "@synapse/tour-engine";
import type { Scene } from "@synapse/contracts";
import { useCan } from "@/lib/session";
import { Button, ErrorBanner, Modal, QueryBoundary, TextField } from "../ui";
import { usePublish } from "./usePublish";
import { useSaveMaterialVariant, variantSlug } from "./useSaveMaterialVariant";

const PREVIEW_WIDTH = 2048;
const MAX_LABEL = 40;
const names = MATERIAL_NAMES.es;

interface Props {
  scene: Scene;
  masks: readonly string[];
  existingSlugs: readonly string[];
  onClose: () => void;
}

export function MaterialEditor({ scene, masks, existingSlugs, onClose }: Props) {
  const source = useQuery({
    queryKey: ["masked-panorama", scene.panoramaUrl],
    queryFn: () => loadMaskedPanorama(scene.panoramaUrl, masks, PREVIEW_WIDTH),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const parts = useMemo(() => (source.data ? visibleParts(source.data.masks) : []), [source.data]);
  const [colors, setColors] = useState<PartColors>({});
  const [label, setLabel] = useState("");
  const [labelError, setLabelError] = useState<string>();
  const previewUrl = useRepaintedPanorama(source.data, colors);
  const view = useRef<PanoView>(scene.initialView);
  const save = useSaveMaterialVariant(scene, masks);

  const shown = previewUrl ? { ...scene, panoramaUrl: previewUrl, previewUrl: null, cubeMap: null } : scene;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = label.trim();
    const error = !name ? "Poné un nombre, por ejemplo «Sillón azul»." : existingSlugs.includes(variantSlug(scene, name)) ? "Ya hay una variante con ese nombre." : undefined;
    setLabelError(error);
    if (!error) save.mutate({ colors, label: name });
  };

  if (save.isSuccess) {
    return (
      <Modal title="Variante guardada" onClose={onClose} testId="material-editor">
        <SavedVariant developmentId={scene.developmentId} label={label.trim()} sceneName={scene.name} />
      </Modal>
    );
  }
  return (
    <Modal title={`Cambiar materiales · ${scene.name}`} onClose={save.isPending ? () => undefined : onClose} testId="material-editor" wide>
      <PanoramaViewer
        scene={shown}
        hotspots={[]}
        onNavigate={() => undefined}
        initialView={view.current}
        onViewChange={(next) => {
          view.current = next;
        }}
        className="h-72 w-full rounded-md sm:h-96"
      />
      <p className="mt-2 text-sm text-ink-muted">Arrastrá para mirar alrededor. Cambia el color y conserva la luz, las sombras y la forma: para otro modelo de mueble hace falta un render nuevo.</p>
      <QueryBoundary query={source}>
        {() =>
          parts.length === 0 ? (
            <p className="mt-4 text-sm text-ink-soft">En esta vista no hay sillones, pisos ni paredes para cambiar.</p>
          ) : (
            <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-4">
              <fieldset disabled={save.isPending} className="flex flex-col gap-3">
                <legend className="sr-only">Colores</legend>
                {parts.map((part) => (
                  <PartRow key={part.id} part={part} value={colors[part.id]} onChange={(hex) => setColors((all) => ({ ...all, [part.id]: hex }))} />
                ))}
              </fieldset>
              <TextField
                label="Nombre que ve el comprador"
                value={label}
                maxLength={MAX_LABEL}
                disabled={save.isPending}
                error={labelError}
                placeholder="Sillón azul"
                testId="material-label"
                onChange={(e) => setLabel(e.target.value)}
              />
              <ErrorBanner error={save.error} testId="material-error" />
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="primary" disabled={!hasColors(colors) || save.isPending} data-testid="material-save">
                  {save.isPending ? "Guardando…" : "Guardar como variante"}
                </Button>
                <span role="status" className="text-sm text-ink-muted">
                  {save.isPending ? `${save.step} No cierres esta pestaña.` : ""}
                </span>
              </div>
            </form>
          )
        }
      </QueryBoundary>
    </Modal>
  );
}

function PartRow({ part, value, onChange }: { part: Part; value: string | undefined; onChange: (hex: string | undefined) => void }) {
  return (
    <div role="group" aria-label={names.parts[part.id]} className="flex flex-wrap items-center gap-2" data-testid={`material-part-${part.id}`}>
      <span className="w-full text-sm sm:w-48 font-medium text-ink">{names.parts[part.id]}</span>
      {SWATCHES.map(({ id, hex }) => (
        <button
          key={hex}
          type="button"
          title={names.swatches[id]}
          aria-label={names.swatches[id]}
          aria-pressed={value === hex}
          onClick={() => onChange(hex)}
          style={{ backgroundColor: hex }}
          className={`size-10 rounded-full border border-line-strong sm:size-8 ${value === hex ? "ring-2 ring-syn-ice ring-offset-2 ring-offset-syn-base" : ""}`}
        />
      ))}
      <label className="flex items-center gap-1 text-sm text-ink-soft">
        <input type="color" value={value ?? "#888888"} aria-label={`Otro color para ${names.parts[part.id]}`} onChange={(e) => onChange(e.target.value)} className="h-10 w-10 sm:h-8" />
        Otro
      </label>
      {value ? (
        <Button variant="ghost" onClick={() => onChange(undefined)}>
          Original
        </Button>
      ) : null}
    </div>
  );
}

function SavedVariant({ developmentId, label, sceneName }: { developmentId: string; label: string; sceneName: string }) {
  const canPublish = useCan("development:publish");
  const publish = usePublish(developmentId);
  return (
    <div className="flex flex-col items-start gap-3 text-sm" role="status" data-testid="material-saved">
      <p>
        «{label}» quedó guardada en {sceneName}. {publish.isSuccess ? "Ya está en el sitio: el comprador la elige en el recorrido 360." : "Falta publicarla para que se vea en el sitio."}
      </p>
      <ErrorBanner error={publish.error} />
      {canPublish && !publish.isSuccess ? (
        <Button variant="primary" disabled={publish.isPending} onClick={() => publish.mutate()} data-testid="material-publish">
          {publish.isPending ? "Publicando…" : "Publicar en el sitio"}
        </Button>
      ) : null}
    </div>
  );
}
