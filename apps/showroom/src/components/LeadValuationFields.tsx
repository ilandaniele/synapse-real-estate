"use client";

import { PROPERTY_TYPE_LABELS, PROPERTY_TYPES } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";
import { INPUT } from "./LeadForm";

export const VALUATION_FIELDS = ["address", "propertyType", "area", "bedrooms"] as const;
export type ValuationField = (typeof VALUATION_FIELDS)[number];

interface LeadValuationFieldsProps {
  uid: string;
  errors: Partial<Record<ValuationField, string>>;
}

/** The visitor's property for a «Cotizá tu propiedad» request. */
export function LeadValuationFields({ uid, errors }: LeadValuationFieldsProps) {
  const { locale, t } = useI18n();
  const describedBy = (k: ValuationField) => (errors[k] ? `${uid}-${k}-err` : undefined);
  const control = (k: ValuationField) => ({
    id: `${uid}-${k}`,
    name: k,
    "data-testid": `lead-${k}`,
    className: INPUT,
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": describedBy(k),
  });
  const label = (k: ValuationField, required: boolean) => (
    <label htmlFor={`${uid}-${k}`} className="mb-1 block text-sm font-medium">
      {t.lead[k]} {required ? <span aria-hidden="true">*</span> : null}
    </label>
  );
  const error = (k: ValuationField) =>
    errors[k] ? (
      <p id={describedBy(k)} role="alert" className="mt-1 text-sm text-red-700">
        {errors[k]}
      </p>
    ) : null;

  return (
    <>
      <div>
        {label("address", true)}
        <input {...control("address")} type="text" autoComplete="street-address" required />
        {error("address")}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          {label("propertyType", true)}
          <select {...control("propertyType")} defaultValue="BUILDING_UNIT">
            {PROPERTY_TYPES.map((type) => (
              <option key={type} value={type}>
                {PROPERTY_TYPE_LABELS[locale][type]}
              </option>
            ))}
          </select>
          {error("propertyType")}
        </div>
        <div>
          {label("area", true)}
          <input {...control("area")} type="number" inputMode="decimal" min={1} step="any" required />
          {error("area")}
        </div>
        <div>
          {label("bedrooms", false)}
          <input {...control("bedrooms")} type="number" inputMode="numeric" min={0} max={50} step={1} />
          {error("bedrooms")}
        </div>
      </div>
    </>
  );
}
