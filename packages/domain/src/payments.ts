import { toMinorUnits } from "./money";

export type PaymentBreakdown = { downPayment: string; balance: string; installment: string | null };

const fromMinorUnits = (minor: bigint) => `${minor / 100n}.${String(minor % 100n).padStart(2, "0")}`;

export function paymentBreakdown(amount: string, downPaymentPercent: number, installments: number): PaymentBreakdown {
  const total = toMinorUnits(amount);
  const downPayment = (total * BigInt(downPaymentPercent) + 50n) / 100n;
  const balance = total - downPayment;
  const count = BigInt(installments);
  const installment = balance > 0n && count > 0n ? fromMinorUnits((balance + count - 1n) / count) : null;
  return { downPayment: fromMinorUnits(downPayment), balance: fromMinorUnits(balance), installment };
}
