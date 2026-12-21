const CONFIGURED_SALES_SITE = process.env.NEXT_PUBLIC_SHOWROOM_URL ?? "http://localhost:3000";

export function salesSiteUrl(adminOrigin: string): string {
  return CONFIGURED_SALES_SITE || adminOrigin.replace("://admin.", "://");
}
