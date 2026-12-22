"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { PanoramaViewer, type PanoView } from "@synapse/tour-engine";
import type { Scene } from "@synapse/contracts";
import { loadMaskedPanorama, recoloredJpeg } from "@/lib/masked-panorama";
import { visibleParts, type Part, type PartColors } from "@/lib/recolor";
import { useCan } from "@/lib/session";
import { Button, ErrorBanner, Modal, QueryBoundary, TextField } from "../ui";
import { usePublish } from "./usePublish";
import { useSaveMaterialVariant, variantSlug } from "./useSaveMaterialVariant";

const PREVIEW_WIDTH = 2048;
const PREVIEW_DELAY_MS = 250;
const MAX_LABEL = 40;
const SWATCHES = [
  { name: "Blanco", hex: "#f2f0ea" },
  { name: "Arena", hex: "#cdb897" },
  { name: "Gris", hex: "#8a8d8f" },
  { name: "Grafito", hex: "#3b3d40" },
  { name: "Nogal", hex: "#5a3a22" },
  { name: "Terracota", hex: "#a8553a" },
  { name: "Oliva", hex: "#6b7148" },
  { name: "Azul", hex: "#2f4f6f" },
];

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
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const view = useRef<PanoView>(scene.initialView);
  const save = useSaveMaterialVariant(scene, masks);
  const hasColors = Object.values(colors).some(Boolean);

  useEffect(() => {
    const data = source.data;
    if (!data || !hasColors) {
      setPreviewUrl(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const url = URL.createObjectURL(await recoloredJpeg(data, colors));
      if (cancelled) URL.revokeObjectURL(url);
      else setPreviewUrl(url);
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source.data, colors, hasColors]);
  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl]);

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
      <p className="mt-2 text-sm text-gray-600">Arrastrá para mirar alrededor. Cambia el color y conserva la luz, las sombras y la forma: para otro modelo de mueble hace falta un render nuevo.</p>
      <QueryBoundary query={source}>
        {() =>
          parts.length === 0 ? (
            <p className="mt-4 text-sm text-gray-700">En esta vista no hay sillones, pisos ni paredes para cambiar.</p>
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
                <Button type="submit" variant="primary" disabled={!hasColors || save.isPending} data-testid="material-save">
                  {save.isPending ? "Guardando…" : "Guardar como variante"}
                </Button>
                <span role="status" className="text-sm text-gray-600">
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
    <div role="group" aria-label={part.label} className="flex flex-wrap items-center gap-2" data-testid={`material-part-${part.id}`}>
      <span className="w-full text-sm sm:w-48 font-medium text-gray-800">{part.label}</span>
      {SWATCHES.map(({ name, hex }) => (
        <button
          key={hex}
          type="button"
          title={name}
          aria-label={name}
          aria-pressed={value === hex}
          onClick={() => onChange(hex)}
          style={{ backgroundColor: hex }}
          className={`size-10 rounded-full border border-gray-300 sm:size-8 ${value === hex ? "ring-2 ring-blue-600 ring-offset-2" : ""}`}
        />
      ))}
      <label className="flex items-center gap-1 text-sm text-gray-700">
        <input type="color" value={value ?? "#888888"} aria-label={`Otro color para ${part.label}`} onChange={(e) => onChange(e.target.value)} className="h-10 w-10 sm:h-8" />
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
