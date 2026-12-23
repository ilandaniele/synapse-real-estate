"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MemberInput, type Member, type PasswordResetLink } from "@synapse/contracts";
import { ROLES, type Role } from "@synapse/domain";
import { EmptyState } from "@synapse/ui";
import { api, ApiRequestError } from "@/lib/api";
import { keys, useMembers } from "@/lib/queries";
import { useCan, useUser } from "@/lib/session";
import { formatDateTime, ROLE_LABELS } from "@/lib/format";
import { apiFieldErrors, zodFieldErrors, type FieldErrors } from "@/lib/forms";
import { ConfirmDelete } from "@/components/content";
import { InviteDialog, PendingInvitations } from "@/components/Invitations";
import { CopyableLink } from "@/components/CopyableLink";
import { Button, ErrorBanner, Modal, PageHeader, QueryBoundary, SelectField, TableShell, TD, TextField, TH } from "@/components/ui";

const MEMBER_ERROR_MESSAGES: Record<string, string> = {
  LAST_OWNER: "La organización debe tener al menos un propietario.",
  MEMBER_IN_OTHER_ORGANIZATIONS: "Este usuario también pertenece a otra organización: debe restablecer la contraseña desde «¿Olvidaste tu contraseña?».",
};

function memberError(error: unknown): unknown {
  const message = error instanceof ApiRequestError ? MEMBER_ERROR_MESSAGES[error.code] : undefined;
  return message ? new Error(message) : error;
}

function RoleOptions() {
  return ROLES.map((role) => (
    <option key={role} value={role}>
      {ROLE_LABELS[role]}
    </option>
  ));
}

export default function MembersPage() {
  if (!useCan("member:manage")) {
    return <EmptyState title="Sin permiso" description="Solo los propietarios pueden gestionar miembros." />;
  }
  return <MembersView />;
}

function MembersView() {
  const members = useMembers();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<{ mode: "create" } | { mode: "invite" } | { mode: "edit"; member: Member } | null>(null);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: keys.members });

  const changeRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => api<Member>(`/admin/members/${id}`, { method: "PATCH", body: { role } }),
    onSettled: refresh,
  });

  return (
    <>
      <PageHeader
        title="Miembros"
        description="Personas con acceso al backoffice de tu organización."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setDialog({ mode: "invite" })} data-testid="member-invite-open">
              Invitar por email
            </Button>
            <Button onClick={() => setDialog({ mode: "create" })} data-testid="member-create-open">
              Nuevo miembro
            </Button>
          </div>
        }
      />
      <div className="flex flex-col gap-3">
        <ErrorBanner error={memberError(changeRole.error)} testId="member-role-error" />
        <QueryBoundary query={members} isEmpty={(items) => items.length === 0} emptyTitle="No hay miembros">
          {(items) => (
            <TableShell caption="Miembros" testId="member-table">
              <thead>
                <tr>
                  <th className={TH}>Email</th>
                  <th className={TH}>Nombre</th>
                  <th className={TH}>Rol</th>
                  <th className={TH}>Alta</th>
                  <th className={TH}>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((member) => (
                  <tr key={member.id} data-testid="member-row">
                    <td className={TD}>{member.email}</td>
                    <td className={TD}>{member.name}</td>
                    <td className={TD}>
                      <label className="sr-only" htmlFor={`role-${member.id}`}>
                        Rol de {member.email}
                      </label>
                      <select
                        id={`role-${member.id}`}
                        value={member.role}
                        disabled={changeRole.isPending}
                        data-testid="member-role"
                        className="min-h-10 rounded-md border border-line-strong bg-syn-base px-2 text-sm"
                        onChange={(e) => changeRole.mutate({ id: member.id, role: e.target.value as Role })}
                      >
                        <RoleOptions />
                      </select>
                    </td>
                    <td className={TD}>{formatDateTime(member.createdAt)}</td>
                    <td className={TD}>
                      <Button onClick={() => setDialog({ mode: "edit", member })} aria-label={`Gestionar ${member.email}`} data-testid="member-manage">
                        Gestionar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </QueryBoundary>
        <PendingInvitations />
      </div>
      {dialog?.mode === "invite" ? <InviteDialog onClose={() => setDialog(null)} roleOptions={<RoleOptions />} /> : null}
      {dialog?.mode === "create" ? <CreateMemberDialog onClose={() => setDialog(null)} onCreated={refresh} /> : null}
      {dialog?.mode === "edit" ? <ManageMemberDialog member={dialog.member} onClose={() => setDialog(null)} onDeleted={refresh} /> : null}
    </>
  );
}

function CreateMemberDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("EDITOR");
  const [password, setPassword] = useState("");
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});

  const create = useMutation({
    mutationFn: (input: MemberInput) => api<Member>("/admin/members", { method: "POST", body: input }),
    onSuccess: () => {
      onCreated();
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = MemberInput.safeParse({ email, name, role, password });
    if (!parsed.success) {
      setClientErrors(zodFieldErrors(parsed.error));
      return;
    }
    setClientErrors({});
    create.mutate(parsed.data);
  };

  const errors = { ...apiFieldErrors(create.error), ...clientErrors };

  return (
    <Modal title="Nuevo miembro" onClose={onClose} testId="member-dialog">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3" data-testid="member-form">
        <TextField label="Email" type="email" autoComplete="off" value={email} error={errors.email} testId="member-field-email" onChange={(e) => setEmail(e.target.value)} />
        <TextField label="Nombre" value={name} error={errors.name} testId="member-field-name" onChange={(e) => setName(e.target.value)} />
        <SelectField label="Rol" value={role} error={errors.role} testId="member-field-role" onChange={(e) => setRole(e.target.value as Role)}>
          <RoleOptions />
        </SelectField>
        <TextField
          label="Contraseña inicial"
          type="password"
          autoComplete="new-password"
          value={password}
          error={errors.password}
          hint="Mínimo 12 caracteres. Compártela por un canal seguro; el miembro puede cambiarla en «Mi cuenta»."
          testId="member-field-password"
          onChange={(e) => setPassword(e.target.value)}
        />
        <ErrorBanner error={create.error} testId="member-form-error" />
        <div>
          <Button type="submit" variant="primary" disabled={create.isPending} data-testid="member-save">
            {create.isPending ? "Creando…" : "Crear miembro"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetLinkSection({ member }: { member: Member }) {
  const issue = useMutation({
    mutationFn: () => api<PasswordResetLink>(`/admin/members/${member.id}/password-reset-link`, { method: "POST" }),
  });
  return (
    <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
      {issue.data ? (
        <CopyableLink
          label="Enlace para restablecer la contraseña"
          link={issue.data.resetLink}
          hint="Envíalo por un canal seguro. Es de un solo uso, vence en 1 hora y cierra las sesiones abiertas del miembro."
          testId="member-reset-link"
        />
      ) : (
        <div>
          <Button disabled={issue.isPending} onClick={() => issue.mutate()} data-testid="member-reset-link-create">
            Generar enlace para restablecer contraseña
          </Button>
        </div>
      )}
      <ErrorBanner error={memberError(issue.error)} testId="member-reset-link-error" />
    </div>
  );
}

function ManageMemberDialog({ member, onClose, onDeleted }: { member: Member; onClose: () => void; onDeleted: () => void }) {
  const isSelf = useUser().email === member.email;
  return (
    <Modal title={member.email} onClose={onClose} testId="member-manage-dialog">
      <p className="text-sm text-ink-soft">
        {member.name} · {ROLE_LABELS[member.role]}
      </p>
      {isSelf ? <p className="mt-2 text-sm text-ink-muted">Esta es tu cuenta: si te quitas, perderás el acceso.</p> : null}
      <ResetLinkSection member={member} />
      <ConfirmDelete
        subject={`a ${member.email} de la organización`}
        buttonLabel="Quitar miembro"
        testId="member-delete"
        remove={() =>
          api<void>(`/admin/members/${member.id}`, { method: "DELETE" }).catch((error: unknown) => {
            throw memberError(error);
          })
        }
        onDeleted={() => {
          onDeleted();
          onClose();
        }}
      />
    </Modal>
  );
}
