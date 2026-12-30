"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { PasswordResetConfirm } from "@synapse/contracts";
import { useHashToken } from "@synapse/ui";
import { ACCOUNT_LINK, AccountCard } from "@/components/account/AccountCard";
import { AccountError, AccountInput } from "@/components/account/AccountFields";
import { BTN_PRIMARY } from "@/components/UnitCard";
import { useI18n } from "@/i18n/I18nProvider";
import { useBuyerResetConfirm } from "@/lib/buyer";
import { buyerErrorKey } from "@/lib/buyer-state";

export default function NewPasswordPage() {
  const uid = useId();
  const { t } = useI18n();
  const token = useHashToken();
  const [invalidPassword, setInvalidPassword] = useState(false);
  const confirm = useBuyerResetConfirm();
  const errorKey = token === null ? "resetLink" : confirm.isError ? buyerErrorKey(confirm.error, "reset") : null;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    const parsedPassword = PasswordResetConfirm.shape.password.safeParse(password);
    setInvalidPassword(!parsedPassword.success);
    if (parsedPassword.success && token) confirm.mutate({ token, password: parsedPassword.data });
  }

  return (
    <AccountCard title={t.account.resetTitle} intro={t.account.resetIntro}>
      {confirm.isSuccess ? (
        <p role="status" data-testid="buyer-reset-done">
          {t.account.resetDone}
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          {token === null ? null : (
            <AccountInput
              id={`${uid}-password`}
              field="password"
              label={t.account.newPassword}
              type="password"
              autoComplete="new-password"
              hint={t.account.passwordHint}
              error={invalidPassword ? t.account.fields.password : undefined}
            />
          )}
          <AccountError errorKey={errorKey} />
          {token === null ? null : (
            <button type="submit" disabled={!token || confirm.isPending} data-testid="buyer-reset-submit" className={`${BTN_PRIMARY} justify-center disabled:opacity-60`}>
              {confirm.isPending ? t.account.submitting : t.account.resetSubmit}
            </button>
          )}
        </form>
      )}
      <div className="mt-4 flex flex-wrap gap-x-6">
        <Link href="/cuenta" className={ACCOUNT_LINK}>
          {confirm.isSuccess ? t.account.signIn : t.account.backToSignIn}
        </Link>
        {errorKey === "resetLink" ? (
          <Link href="/cuenta/recuperar" data-testid="buyer-ask-new-link" className={ACCOUNT_LINK}>
            {t.account.askNewLink}
          </Link>
        ) : null}
      </div>
    </AccountCard>
  );
}
