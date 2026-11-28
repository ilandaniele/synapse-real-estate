import type { Locale } from "./locale";

export const PROPERTY_TYPES = ["BUILDING_UNIT", "DUPLEX", "SINGLE_HOUSE", "COMMERCIAL"] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_TYPE_LABELS: Record<Locale, Record<PropertyType, string>> = {
  es: { BUILDING_UNIT: "Departamento en edificio", DUPLEX: "Dúplex", SINGLE_HOUSE: "Casa", COMMERCIAL: "Local comercial" },
  en: { BUILDING_UNIT: "Apartment", DUPLEX: "Duplex", SINGLE_HOUSE: "House", COMMERCIAL: "Commercial unit" },
};
