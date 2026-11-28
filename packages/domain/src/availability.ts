import type { Locale } from "./locale";

export const UNIT_STATUSES = ["AVAILABLE", "PRESALE", "COMING_SOON", "RESERVED", "BLOCKED", "SOLD", "NOT_AVAILABLE", "UNLISTED"] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export interface StatusMeta {
  label: string;
  color: string;
}

export const STATUS_LABELS: Record<Locale, Record<UnitStatus, string>> = {
  es: {
    AVAILABLE: "Disponible",
    PRESALE: "Preventa",
    COMING_SOON: "Próximamente",
    RESERVED: "Reservada",
    BLOCKED: "Bloqueada",
    SOLD: "Vendida",
    NOT_AVAILABLE: "No disponible",
    UNLISTED: "No publicada",
  },
  en: {
    AVAILABLE: "Available",
    PRESALE: "Pre-sale",
    COMING_SOON: "Coming soon",
    RESERVED: "Reserved",
    BLOCKED: "Blocked",
    SOLD: "Sold",
    NOT_AVAILABLE: "Not available",
    UNLISTED: "Unlisted",
  },
};

export const STATUS_META: Record<UnitStatus, StatusMeta> = {
  AVAILABLE: { label: STATUS_LABELS.es.AVAILABLE, color: "#3fae6a" },
  PRESALE: { label: STATUS_LABELS.es.PRESALE, color: "#2f7fc1" },
  COMING_SOON: { label: STATUS_LABELS.es.COMING_SOON, color: "#8e6cc4" },
  RESERVED: { label: STATUS_LABELS.es.RESERVED, color: "#e0a526" },
  BLOCKED: { label: STATUS_LABELS.es.BLOCKED, color: "#4b5058" },
  SOLD: { label: STATUS_LABELS.es.SOLD, color: "#d0473f" },
  NOT_AVAILABLE: { label: STATUS_LABELS.es.NOT_AVAILABLE, color: "#b0b4ba" },
  UNLISTED: { label: STATUS_LABELS.es.UNLISTED, color: "#8a8f98" },
};

const ALLOWED_TRANSITIONS: Record<UnitStatus, readonly UnitStatus[]> = {
  UNLISTED: ["AVAILABLE", "PRESALE", "COMING_SOON"],
  COMING_SOON: ["PRESALE", "AVAILABLE", "UNLISTED"],
  PRESALE: ["AVAILABLE", "RESERVED", "SOLD", "BLOCKED", "UNLISTED"],
  AVAILABLE: ["RESERVED", "SOLD", "BLOCKED", "NOT_AVAILABLE", "UNLISTED"],
  RESERVED: ["AVAILABLE", "SOLD", "UNLISTED"],
  BLOCKED: ["AVAILABLE", "PRESALE", "UNLISTED"],
  SOLD: ["AVAILABLE", "UNLISTED"],
  NOT_AVAILABLE: ["AVAILABLE", "UNLISTED"],
};

export function canTransition(from: UnitStatus, to: UnitStatus): boolean {
  return from === to || ALLOWED_TRANSITIONS[from].includes(to);
}

const FOR_SALE: readonly UnitStatus[] = ["AVAILABLE", "PRESALE"];

export function isForSale(status: UnitStatus): boolean {
  return FOR_SALE.includes(status);
}

export function isPubliclyVisible(status: UnitStatus): boolean {
  return status !== "UNLISTED";
}

export const PUBLIC_STATUSES = UNIT_STATUSES.filter(isPubliclyVisible);
