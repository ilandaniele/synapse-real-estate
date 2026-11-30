"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Organization, OrganizationBranding, type OrganizationBrandingPatch } from "@synapse/contracts";
import { Spinner } from "@synapse/ui";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";
import { apiFieldErrors, zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { Button, Card, ErrorBanner, TextField } from "@/components/ui";
import { ImageField, useImageInput } from "@/components/content";

function BrandingForm({ organization }: { organization: Organization }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<OrganizationBranding>({ name: organization.name, tagline: organization.tagline, brandColor: organization.brandColor });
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
    const parsed = OrganizationBranding.safeParse(draft);
    const logoError = logo.validate();
    if (!parsed.success || logoError) {
      setClientErrors({ ...(parsed.success ? {} : zodFieldErrors(parsed.error)), ...(logoError ? { logoAssetId: logoError } : {}) });
      return;
    }
    setClientErrors({});
    save.mutate(parsed.data);
  };

  const errors = { ...apiFieldErrors(save.error), ...clientErrors };
  const set = (field: keyof OrganizationBranding) => (e: { target: { value: string } }) => setDraft({ ...draft, [field]: e.target.value });

  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-3" data-testid="org-brand-form">
      <TextField label="Nombre comercial" value={draft.name} error={errors.name} testId="org-brand-name" onChange={set("name")} />
      <TextField label="Lema" value={draft.tagline} error={errors.tagline} hint="Se muestra en la portada de proyectos. Máximo 160 caracteres." testId="org-brand-tagline" onChange={set("tagline")} />
      <TextField label="Color de marca" type="color" value={draft.brandColor} error={errors.brandColor} testId="org-brand-color" className="w-32" onChange={set("brandColor")} />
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
    <Card title="Marca de la organización">
      {isPending ? <Spinner label="Cargando marca…" /> : error ? <ErrorBanner error={error} testId="org-brand-load-error" /> : <BrandingForm organization={data} />}
    </Card>
  );
}
