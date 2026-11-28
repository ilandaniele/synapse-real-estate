"use client";

import { formatPrice } from "@synapse/domain";

export interface PriceProps {
  amount: string | null;
  currency: string;
  onRequestLabel?: string;
  locale?: string;
  className?: string;
}

/** Renders a decimal-string amount; a null amount is a price on request, an invalid one an em dash. */
export function Price({ amount, currency, locale, className, onRequestLabel = "—" }: PriceProps) {
  let text: string;
  try {
    text = amount === null ? onRequestLabel : formatPrice(amount, currency, locale);
  } catch {
    text = "—";
  }
  return (
    <span data-testid="price" className={className}>
      {text}
    </span>
  );
}
