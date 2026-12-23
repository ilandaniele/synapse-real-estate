"use client";

import { useState, type MouseEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { slugify } from "@synapse/tour-engine";
import type { FloorPlan } from "@synapse/contracts";
import { fromViewBox, type NormalizedPoint } from "@synapse/domain";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";
import { Button, Card, ErrorBanner } from "../ui";

const MAX_POINTS = 100;

const roundPoint = ({ x, y }: NormalizedPoint): NormalizedPoint => ({ x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000 });

function downloadRoute(plan: FloorPlan, points: NormalizedPoint[]) {
  const blob = new Blob([JSON.stringify({ plan: plan.name, points }, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `ruta-camara-${slugify(plan.name)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function CameraRouteEditor({ developmentId, plan, canWrite }: { developmentId: string; plan: FloorPlan; canWrite: boolean }) {
  const queryClient = useQueryClient();
  const [points, setPoints] = useState(plan.cameraRoute);
  const dirty = JSON.stringify(points) !== JSON.stringify(plan.cameraRoute);

  const save = useMutation({
    mutationFn: () => api<FloorPlan>(`/admin/floor-plans/${plan.id}`, { method: "PATCH", body: { cameraRoute: points } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.floorPlans(developmentId) }),
  });

  const addPoint = (e: MouseEvent<SVGSVGElement>) => {
    if (!canWrite || points.length >= MAX_POINTS) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setPoints([...points, roundPoint(fromViewBox({ x: e.clientX - rect.left, y: e.clientY - rect.top }, rect.width, rect.height))]);
  };

  const path = points.map((p) => `${p.x * plan.width},${p.y * plan.height}`).join(" ");

  return (
    <Card
      title="Ruta de cámara"
      actions={<span className="text-xs text-ink-muted" data-testid="route-count">{points.length} puntos</span>}
    >
      <p className="mb-2 text-xs text-ink-muted">
        {canWrite
          ? "Hacé clic en el plano para marcar el recorrido en orden. El script de Blender la usa para el video guía."
          : "Solo lectura: tu rol no puede editar la ruta."}
      </p>
      <ErrorBanner error={save.error} testId="route-error" />
      <div className="relative mx-auto max-w-[900px]" style={{ aspectRatio: `${plan.width} / ${plan.height}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={plan.imageUrl} alt={`Plano ${plan.name}`} draggable={false} className="absolute inset-0 h-full w-full object-contain" />
        <svg
          viewBox={`0 0 ${plan.width} ${plan.height}`}
          preserveAspectRatio="none"
          className={`absolute inset-0 h-full w-full ${canWrite ? "cursor-crosshair" : ""}`}
          onClick={addPoint}
          data-testid="route-canvas"
          role="img"
          aria-label={`Ruta de cámara con ${points.length} puntos`}
        >
          <polyline points={path} fill="none" stroke="#e11d48" strokeWidth={4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {points.map((p, i) => (
            <circle key={i} cx={p.x * plan.width} cy={p.y * plan.height} r={6} fill={i === 0 ? "#16a34a" : "#e11d48"} stroke="#fff" strokeWidth={2} vectorEffect="non-scaling-stroke" data-testid="route-point" />
          ))}
        </svg>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {canWrite ? (
          <>
            <Button onClick={() => setPoints(points.slice(0, -1))} disabled={points.length === 0} data-testid="route-undo">
              Deshacer último punto
            </Button>
            <Button onClick={() => setPoints([])} disabled={points.length === 0} data-testid="route-clear">
              Borrar ruta
            </Button>
            <Button variant="primary" onClick={() => save.mutate()} disabled={!dirty || save.isPending} data-testid="route-save">
              {save.isPending ? "Guardando…" : "Guardar ruta"}
            </Button>
          </>
        ) : null}
        <Button onClick={() => downloadRoute(plan, points)} disabled={points.length < 2} data-testid="route-download">
          Descargar para Blender
        </Button>
      </div>
    </Card>
  );
}
