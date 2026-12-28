export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");
export const DEVELOPMENT_SLUG = "lomas-del-faro";
export const ORGANIZATION_SLUG = process.env.NEXT_PUBLIC_ORGANIZATION_SLUG || "synapse-demo";
export const VENDOR_CONTACT_URL = process.env.NEXT_PUBLIC_VENDOR_CONTACT_URL ?? "";
export const SHOWROOM_BASE_DOMAIN = process.env.NEXT_PUBLIC_SHOWROOM_BASE_DOMAIN ?? "";
/** The API as the showroom server reaches it, which may differ from the address the browser uses. */
export const SERVER_API_URL = (process.env.API_INTERNAL_URL || API_URL).replace(/\/+$/, "");
export const manifestUrl = (slug: string, api = API_URL) => `${api}/api/v1/public/developments/${slug}/manifest`;
export const portfolioUrl = (organizationSlug: string, api = API_URL) => `${api}/api/v1/public/organizations/${organizationSlug}`;
export const unitDevelopmentsUrl = (organizationSlug: string, unitSlug: string, api = API_URL) => `${portfolioUrl(organizationSlug, api)}/units/${unitSlug}`;
export const LEADS_URL = `${API_URL}/api/v1/public/leads`;
export const SALES_INQUIRIES_URL = `${API_URL}/api/v1/public/sales-inquiries`;
export const RESERVATIONS_URL = `${API_URL}/api/v1/public/reservations`;
export const VISITS_URL = `${API_URL}/api/v1/public/visits`;
export const BUYER_URL = `${API_URL}/api/v1/buyer`;
export const AUTH_PROVIDERS_URL = `${API_URL}/api/v1/auth/providers`;
export const SITE_URL = (process.env.SHOWROOM_PUBLIC_URL || "http://localhost:3000").replace(/\/+$/, "");
