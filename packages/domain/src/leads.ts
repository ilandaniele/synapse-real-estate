/** CONTACT asks about a listed unit or development; VALUATION is «Cotizá tu propiedad», the visitor's own property. */
export const LEAD_KINDS = ["CONTACT", "VALUATION"] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];
