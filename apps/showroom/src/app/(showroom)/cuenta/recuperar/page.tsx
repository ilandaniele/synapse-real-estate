"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { PasswordResetRequest } from "@synapse/contracts";
import { ACCOUNT_LINK, AccountCard } from "@/components/account/AccountCard";
import { AccountError, AccountInput } from "@/components/account/AccountFields";
import { BTN_PRIMARY } from "@/components/UnitCard";
import { useI18n } from "@/i18n/I18nProvider";
import { useBuyerResetRequest } from "@/lib/buyer";
import { buyerErrorKey } from "@/lib/buyer-state";

export default function RecoverPasswordPage() {
  const uid = useId();
  const { t } = useI18n();
  const [invalidEmail, setInvalidEmail] = useState(false);
  const request = useBuyerResetRequest();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = PasswordResetRequest.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    setInvalidEmail(!parsed.success);
    if (parsed.success) request.mutate(parsed.data);
  }

  return (
    <AccountCard title={t.account.forgotTitle} intro={t.account.forgotIntro}>
      {request.isSuccess ? (
        <p role="status" data-testid="buyer-forgot-sent">
          {t.account.forgotSent}
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <AccountInput id={`${uid}-email`} field="email" label={t.account.email} type="email" autoComplete="email" error={invalidEmail ? t.account.fields.email : undefined} />
          <AccountError errorKey={request.isError ? buyerErrorKey(request.error, "password") : null} />
          <button type="submit" disabled={request.isPending} data-testid="buyer-forgot-submit" className={`${BTN_PRIMARY} justify-center disabled:opacity-60`}>
            {request.isPending ? t.account.submitting : t.account.forgotSubmit}
          </button>
        </form>
      )}
      <Link href="/cuenta" className={`${ACCOUNT_LINK} mt-4`}>
        {t.account.backToSignIn}
      </Link>
    </AccountCard>
  );
}
