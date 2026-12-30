"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { BuyerErrorKey } from "@/lib/buyer-state";
import { INPUT } from "../LeadForm";

export type AccountField = "name" | "email" | "password";

export function AccountInput({ id, field, label, type, autoComplete, hint, error }: {
  id: string;
  field: AccountField;
  label: string;
  type: string;
  autoComplete: string;
  hint?: string;
  error?: string;
}) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={field}
        type={type}
        autoComplete={autoComplete}
        required
        data-testid={`buyer-${field}`}
        className={INPUT}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-600">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AccountError({ errorKey }: { errorKey: BuyerErrorKey | null }) {
  const { t } = useI18n();
  if (!errorKey) return null;
  return (
    <p role="alert" data-testid="buyer-error" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
      {t.account.errors[errorKey]}
    </p>
  );
}
