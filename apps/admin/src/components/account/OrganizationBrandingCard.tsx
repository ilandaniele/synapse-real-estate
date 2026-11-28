"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Organization, OrganizationBranding } from "@synapse/contracts";
import { Spinner } from "@synapse/ui";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";
import { apiFieldErrors, zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { Button, Card, ErrorBanner, TextField } from "@/components/ui";

function BrandingForm({ organization }: { organization: Organization }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<OrganizationBranding>({ name: organization.name, tagline: organization.tagline, brandColor: organization.brandColor });
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});

  const save = useMutation({
    mutationFn: (input: OrganizationBranding) => api<Organization>("/admin/organization", { method: "PATCH", body: input }),
    onSuccess: (saved) => queryClient.setQueryData(keys.organization, saved),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = OrganizationBranding.safeParse(draft);
    if (!parsed.success) {
      setClientErrors(zodFieldErrors(parsed.error));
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
