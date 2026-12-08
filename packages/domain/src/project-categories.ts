import type { Locale } from "./locale";

export const PROJECT_CATEGORIES = ["MULTIFAMILY", "SINGLE_FAMILY", "TWO_FAMILY", "HOUSING_COMPLEX"] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export const PROJECT_CATEGORY_LABELS: Record<Locale, Record<ProjectCategory, string>> = {
  es: {
    MULTIFAMILY: "Vivienda multifamiliar",
    SINGLE_FAMILY: "Viviendas unifamiliares residenciales",
    TWO_FAMILY: "Vivienda bifamiliar",
    HOUSING_COMPLEX: "Conjuntos habitacionales",
  },
  en: {
    MULTIFAMILY: "Multi-family housing",
    SINGLE_FAMILY: "Single-family homes",
    TWO_FAMILY: "Two-family housing",
    HOUSING_COMPLEX: "Housing complexes",
  },
};

export const CONSTRUCTION_STAGES = ["PRESALE", "UNDER_CONSTRUCTION", "FINISHED"] as const;
export type ConstructionStage = (typeof CONSTRUCTION_STAGES)[number];

export const CONSTRUCTION_STAGE_LABELS: Record<Locale, Record<ConstructionStage, string>> = {
  es: { PRESALE: "En pozo", UNDER_CONSTRUCTION: "En construcción", FINISHED: "Terminado" },
  en: { PRESALE: "Pre-sale", UNDER_CONSTRUCTION: "Under construction", FINISHED: "Finished" },
};
