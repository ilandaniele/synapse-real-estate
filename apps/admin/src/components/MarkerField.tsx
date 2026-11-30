"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { parseNumber, type FieldErrors } from "@/lib/forms";
import { useDevelopment } from "@/lib/queries";
import { Button, TextField } from "./ui";

const ModelPointPicker = dynamic(() => import("@synapse/3d-engine").then((m) => m.ModelPointPicker), { ssr: false });

const AXES = ["X", "Y", "Z"] as const;

export function useMarkerInput(initial: readonly number[] | null | undefined) {
  const [values, setValues] = useState<string[]>(initial?.map(String) ?? ["", "", ""]);
  const parsed = values.every((v) => v.trim() === "") ? null : values.map(parseNumber);
  return { values, setValues, parsed };
}

function asPosition(values: string[]) {
  const [x, y, z] = values.map(parseNumber) as [number, number, number];
  return [x, y, z].every(Number.isFinite) ? ([x, y, z] as const) : null;
}

export function MarkerField({
  legend,
  values,
  setValues,
  errors,
  testId,
  developmentId,
}: {
  legend: string;
  values: string[];
  setValues: (values: string[]) => void;
  errors: FieldErrors;
  testId: string;
  developmentId: string;
}) {
  const [picking, setPicking] = useState(false);
  const modelUrl = useDevelopment(developmentId).data?.modelUrl;
  const error = Object.entries(errors).find(([key]) => key.startsWith("markerPosition"))?.[1];
  return (
    <fieldset className="md:col-span-full" data-testid={testId}>
      <legend className="text-sm font-medium text-slate-800">{legend}</legend>
      <div className="mt-1 grid grid-cols-3 gap-3">
        {AXES.map((axis, i) => (
          <TextField
            key={axis}
            label={axis}
            inputMode="decimal"
            value={values[i]}
            testId={`${testId}-${axis.toLowerCase()}`}
            onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))}
          />
        ))}
      </div>
      <p className={`mt-1 text-xs ${error ? "text-red-700" : "text-slate-600"}`}>
        {error ?? "Coordenadas del modelo 3D en metros (Y es la altura). Dejá los tres vacíos para no mostrarlo."}
      </p>
      {modelUrl ? (
        <div className="mt-2">
          <Button aria-expanded={picking} onClick={() => setPicking((open) => !open)} data-testid={`${testId}-pick`}>
            {picking ? "Cerrar el modelo 3D" : "Elegir en el modelo 3D"}
          </Button>
          {picking ? (
            <>
              <p className="mt-2 text-xs text-slate-600">Arrastrá para girar y hacé clic donde va la etiqueta.</p>
              <ModelPointPicker
                modelUrl={modelUrl}
                value={asPosition(values)}
                onPick={(position) => setValues(position.map(String))}
                className="mt-1 h-80 overflow-hidden rounded-md border border-slate-300 bg-slate-100"
              />
            </>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}
