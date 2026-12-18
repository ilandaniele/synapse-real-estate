"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Organization, OrganizationBranding, type OrganizationBrandingPatch } from "@synapse/contracts";
import { SITE_FONT_LABELS, SITE_FONTS } from "@synapse/domain";
import { Spinner } from "@synapse/ui";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";
import { apiFieldErrors, zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { Button, Card, ErrorBanner, SelectField, TextAreaField, TextField } from "@/components/ui";
import { ImageField, useImageInput } from "@/components/content";

type BrandingDraft = Omit<OrganizationBranding, "whatsappNumber"> & { whatsappNumber: string };

function FontSelect({ label, value, error, testId, onChange }: { label: string; value: string; error?: string; testId: string; onChange: (e: { target: { value: string } }) => void }) {
  return (
    <SelectField label={label} value={value} error={error} testId={testId} onChange={onChange}>
      {SITE_FONTS.map((font) => (
        <option key={font} value={font}>
          {SITE_FONT_LABELS[font]}
        </option>
      ))}
    </SelectField>
  );
}

function BrandingForm({ organization }: { organization: Organization }) {
  const queryClient = useQueryClient();
  const { slug: _slug, logoUrl: _logoUrl, ...branding } = organization;
  const [draft, setDraft] = useState<BrandingDraft>({ ...branding, whatsappNumber: branding.whatsappNumber ?? "" });
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const logo = useImageInput({ required: false });

  const save = useMutation({
    mutationFn: async (input: OrganizationBrandingPatch) => {
      const logoAssetId = input.logoAssetId === undefined ? await logo.upload() : input.logoAssetId;
      return api<Organization>("/admin/organization", { method: "PATCH", body: { ...input, logoAssetId } });
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(keys.organization, saved);
      logo.fieldProps.onFile(null);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = OrganizationBranding.safeParse({ ...draft, whatsappNumber: draft.whatsappNumber.trim() || null });
    const logoError = logo.validate();
    if (!parsed.success || logoError) {
      setClientErrors({ ...(parsed.success ? {} : zodFieldErrors(parsed.error)), ...(logoError ? { logoAssetId: logoError } : {}) });
      return;
    }
    setClientErrors({});
    save.mutate(parsed.data);
  };

  const errors = { ...apiFieldErrors(save.error), ...clientErrors };
  const set = (field: keyof BrandingDraft) => (e: { target: { value: string } }) => setDraft({ ...draft, [field]: e.target.value });

  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-3" data-testid="org-brand-form">
      <TextField label="Nombre comercial" value={draft.name} error={errors.name} testId="org-brand-name" onChange={set("name")} />
      <TextField label="Lema" value={draft.tagline} error={errors.tagline} hint="Se muestra en la portada de proyectos. Máximo 160 caracteres." testId="org-brand-tagline" onChange={set("tagline")} />
      <TextAreaField label="Sobre la empresa" value={draft.about} error={errors.about} hint="Se muestra en el inicio, debajo del logo. Máximo 1200 caracteres." testId="org-brand-about" onChange={set("about")} />
      <TextField label="WhatsApp de la empresa (opcional)" inputMode="tel" value={draft.whatsappNumber} error={errors.whatsappNumber} hint="Formato internacional, p. ej. +5491155550000. Muestra el botón de WhatsApp en todo el sitio." testId="org-brand-whatsapp" onChange={set("whatsappNumber")} />
      <div className="flex flex-wrap gap-4">
        <TextField label="Color principal" type="color" value={draft.brandColor} error={errors.brandColor} hint="Portada, encabezados y fondos oscuros." testId="org-brand-color" className="w-32" onChange={set("brandColor")} />
        <TextField label="Color de botones" type="color" value={draft.accentColor} error={errors.accentColor} hint="Botones y destacados." testId="org-brand-accent" className="w-32" onChange={set("accentColor")} />
      </div>
      <FontSelect label="Fuente de títulos" value={draft.headingFont} error={errors.headingFont} testId="org-brand-heading-font" onChange={set("headingFont")} />
      <FontSelect label="Fuente de textos" value={draft.bodyFont} error={errors.bodyFont} testId="org-brand-body-font" onChange={set("bodyFont")} />
      <ImageField label="Logo (opcional)" currentUrl={organization.logoUrl ?? undefined} error={errors.logoAssetId} testId="org-brand-logo" {...logo.fieldProps} />
      {organization.logoUrl ? (
        <div>
          <Button type="button" disabled={save.isPending} data-testid="org-brand-logo-remove" onClick={() => save.mutate({ logoAssetId: null })}>
            Quitar logo
          </Button>
        </div>
      ) : null}
      <ErrorBanner error={save.error} testId="org-brand-error" />
      {save.isSuccess ? (
        <p role="status" data-testid="org-brand-saved" className="text-sm text-green-800">
          Marca actualizada.
        </p>
      ) : null}
      <div>
        <Button type="submit" variant="primary" disabled={save.isPending} data-testid="org-brand-save">
          {save.isPending ? "Guardando…" : "Guardar marca"}
        </Button>
      </div>
    </form>
  );
}

export function OrganizationBrandingCard() {
  const { data, isPending, error } = useQuery({
    queryKey: keys.organization,
    queryFn: async () => Organization.parse(await api<unknown>("/admin/organization")),
  });

  return (
    <Card title="Marca y apariencia del sitio">
      {isPending ? <Spinner label="Cargando marca…" /> : error ? <ErrorBanner error={error} testId="org-brand-load-error" /> : <BrandingForm organization={data} />}
    </Card>
  );
}
