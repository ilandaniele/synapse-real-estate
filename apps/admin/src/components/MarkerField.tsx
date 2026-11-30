"use client";

import { useState } from "react";
import { parseNumber, type FieldErrors } from "@/lib/forms";
import { TextField } from "./ui";

const AXES = ["X", "Y", "Z"] as const;

export function useMarkerInput(initial: readonly number[] | null | undefined) {
  const [values, setValues] = useState<string[]>(initial?.map(String) ?? ["", "", ""]);
  const parsed = values.every((v) => v.trim() === "") ? null : values.map(parseNumber);
  return { values, setValues, parsed };
}

export function MarkerField({
  legend,
  values,
  setValues,
  errors,
  testId,
}: {
  legend: string;
  values: string[];
  setValues: (values: string[]) => void;
  errors: FieldErrors;
  testId: string;
}) {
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
    </fieldset>
  );
}
