"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PaymentPlanInput, type PaymentPlan } from "@synapse/contracts";
import { api } from "@/lib/api";
import { keys, usePaymentPlans } from "@/lib/queries";
import { useCan } from "@/lib/session";
import { apiFieldErrors, parseNumber, zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { ConfirmDelete } from "../content";
import { Button, ErrorBanner, Modal, QueryBoundary, TableShell, TD, TextAreaField, TextField, TH } from "../ui";
import { EnglishFields, useEnglishText } from "../EnglishFields";

const ENGLISH_FIELDS = [
  { name: "name", label: "Nombre" },
  { name: "description", label: "Descripción" },
];

type EditTarget = { mode: "create" } | { mode: "edit"; plan: PaymentPlan };

export function PaymentPlansTab({ developmentId }: { developmentId: string }) {
  const plans = usePaymentPlans(developmentId);
  const canWrite = useCan("development:write");
  const [target, setTarget] = useState<EditTarget | null>(null);

  const createButton = canWrite ? (
    <Button variant="primary" onClick={() => setTarget({ mode: "create" })} data-testid="payment-plan-create-open">
      Nueva forma de pago
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">Anticipo y cuotas que se calculan en la ficha de cada unidad con precio visible.</p>
        {createButton}
      </div>
      <QueryBoundary
        query={plans}
        isEmpty={(items) => items.length === 0}
        emptyTitle="Todavía no hay formas de pago"
        emptyDescription={canWrite ? "Agrega la primera forma de pago." : undefined}
        emptyAction={createButton}
      >
        {(items) => (
          <TableShell caption="Formas de pago" testId="payment-plans-table">
            <thead>
              <tr>
                <th className={TH}>Orden</th>
                <th className={TH}>Nombre</th>
                <th className={TH}>Anticipo</th>
                <th className={TH}>Cuotas</th>
                <th className={TH}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((plan) => (
                <tr key={plan.id} data-testid="payment-plan-row">
                  <td className={TD}>{plan.sortOrder}</td>
                  <td className={TD}>{plan.name}</td>
                  <td className={TD}>{plan.downPaymentPercent} %</td>
                  <td className={TD}>{plan.installments || "Saldo a la entrega"}</td>
                  <td className={TD}>
                    {canWrite ? (
                      <Button onClick={() => setTarget({ mode: "edit", plan })} aria-label={`Editar ${plan.name}`} data-testid="payment-plan-edit">
                        Editar
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </QueryBoundary>
      {target ? <PaymentPlanDialog key={target.mode === "edit" ? target.plan.id : "new"} developmentId={developmentId} target={target} onClose={() => setTarget(null)} /> : null}
    </div>
  );
}

function PaymentPlanDialog({ developmentId, target, onClose }: { developmentId: string; target: EditTarget; onClose: () => void }) {
  const queryClient = useQueryClient();
  const plan = target.mode === "edit" ? target.plan : null;
  const [name, setName] = useState(plan?.name ?? "");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [downPaymentPercent, setDownPaymentPercent] = useState(String(plan?.downPaymentPercent ?? 30));
  const [installments, setInstallments] = useState(String(plan?.installments ?? 0));
  const [sortOrder, setSortOrder] = useState(String(plan?.sortOrder ?? 0));
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const english = useEnglishText(plan?.translations);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: keys.paymentPlans(developmentId) });

  const save = useMutation({
    mutationFn: (body: PaymentPlanInput) =>
      plan
        ? api<PaymentPlan>(`/admin/payment-plans/${plan.id}`, { method: "PATCH", body })
        : api<PaymentPlan>(`/admin/developments/${developmentId}/payment-plans`, { method: "POST", body }),
    onSuccess: () => {
      refresh();
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = PaymentPlanInput.safeParse({
      name: name.trim(),
      description: description.trim(),
      downPaymentPercent: parseNumber(downPaymentPercent),
      installments: parseNumber(installments),
      sortOrder: parseNumber(sortOrder),
      translations: english.translations,
    });
    if (!parsed.success) {
      setClientErrors(zodFieldErrors(parsed.error));
      return;
    }
    setClientErrors({});
    save.mutate(parsed.data);
  };

  const errors = { ...apiFieldErrors(save.error), ...clientErrors };

  return (
    <Modal title={plan ? `Forma de pago «${plan.name}»` : "Nueva forma de pago"} onClose={onClose} testId="payment-plan-dialog">
      <form onSubmit={submit} noValidate className="grid gap-3 md:grid-cols-2" data-testid="payment-plan-form">
        <TextField label="Nombre" value={name} error={errors.name} testId="payment-plan-field-name" onChange={(e) => setName(e.target.value)} />
        <TextField label="Orden" inputMode="numeric" value={sortOrder} error={errors.sortOrder} hint="Los menores se muestran primero" testId="payment-plan-field-order" onChange={(e) => setSortOrder(e.target.value)} />
        <TextField label="Anticipo (%)" inputMode="numeric" value={downPaymentPercent} error={errors.downPaymentPercent} hint="Entre 0 y 100" testId="payment-plan-field-down" onChange={(e) => setDownPaymentPercent(e.target.value)} />
        <TextField label="Cuotas" inputMode="numeric" value={installments} error={errors.installments} hint="0 = saldo a la entrega" testId="payment-plan-field-installments" onChange={(e) => setInstallments(e.target.value)} />
        <TextAreaField label="Descripción" className="md:col-span-2" value={description} error={errors.description} testId="payment-plan-field-description" onChange={(e) => setDescription(e.target.value)} />
        <EnglishFields fields={ENGLISH_FIELDS} {...english} errors={errors} testId="payment-plan-field-en" />
        <div className="flex flex-col gap-2 md:col-span-2">
          <ErrorBanner error={save.error} testId="payment-plan-form-error" />
          <div>
            <Button type="submit" variant="primary" disabled={save.isPending} data-testid="payment-plan-save">
              {save.isPending ? "Guardando…" : plan ? "Guardar cambios" : "Crear forma de pago"}
            </Button>
          </div>
        </div>
      </form>
      {plan ? (
        <ConfirmDelete
          subject={`la forma de pago «${plan.name}»`}
          buttonLabel="Borrar forma de pago"
          testId="payment-plan-delete"
          remove={() => api<void>(`/admin/payment-plans/${plan.id}`, { method: "DELETE" })}
          onDeleted={() => {
            refresh();
            onClose();
          }}
        />
      ) : null}
    </Modal>
  );
}
