import { INTL_LOCALE, type Locale } from "@synapse/domain";

/** Formats an ISO calendar day (YYYY-MM-DD) without shifting it by the visitor's time zone. */
export function formatDay(day: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

export function formatArea(m2: number, locale: Locale): string {
  return `${new Intl.NumberFormat(INTL_LOCALE[locale]).format(m2)} m²`;
}

export function formatKm(km: number, locale: Locale): string {
  return `${new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 1 }).format(km)} km`;
}

/** Formats a YYYY-MM month as "marzo de 2027" without shifting it by the visitor's time zone. */
export function formatMonth(month: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
}
