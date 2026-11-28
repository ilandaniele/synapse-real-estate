"use client";

import type { PaymentPlan } from "@synapse/contracts";
import { formatPrice, INTL_LOCALE, paymentBreakdown } from "@synapse/domain";
import { useI18n } from "@/i18n/I18nProvider";

export function PaymentPlans({ plans, price, currency }: { plans: readonly PaymentPlan[]; price: string; currency: string }) {
  const { locale, t } = useI18n();
  if (plans.length === 0) return null;
  const money = (amount: string) => formatPrice(amount, currency, INTL_LOCALE[locale]);

  return (
    <section className="mt-10" aria-labelledby="sheet-payment-plans">
      <h2 id="sheet-payment-plans" className="text-xl font-semibold">
        {t.sheet.paymentPlans}
      </h2>
      <ul className="mt-3 grid list-none gap-3 p-0 sm:grid-cols-2" data-testid="payment-plans">
        {plans.map((plan) => {
          const { downPayment, balance, installment } = paymentBreakdown(price, plan.downPaymentPercent, plan.installments);
          return (
            <li key={plan.id} data-testid="payment-plan" className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="font-semibold">{plan.name}</p>
              {plan.description ? <p className="mt-1 text-sm text-slate-600">{plan.description}</p> : null}
              <p className="mt-3 text-sm">{t.sheet.downPayment(plan.downPaymentPercent, money(downPayment))}</p>
              {installment ? (
                <p className="text-sm">{t.sheet.installments(plan.installments, money(installment))}</p>
              ) : balance !== "0.00" ? (
                <p className="text-sm">{t.sheet.balanceOnHandover(money(balance))}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
