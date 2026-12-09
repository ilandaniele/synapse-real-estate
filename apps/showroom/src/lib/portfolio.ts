import { useQuery } from "@tanstack/react-query";
import { OrganizationPortfolio } from "@synapse/contracts";
import { ORGANIZATION_SLUG, SHOWROOM_BASE_DOMAIN, portfolioUrl } from "./config";
import { organizationFromHost } from "./organization-host";

export function currentOrganization(): string {
  return organizationFromHost(window.location.host, SHOWROOM_BASE_DOMAIN, ORGANIZATION_SLUG);
}

async function fetchPortfolio(signal: AbortSignal): Promise<OrganizationPortfolio> {
  const res = await fetch(portfolioUrl(currentOrganization()), { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`portfolio ${res.status}`);
  return OrganizationPortfolio.parse(await res.json());
}

export function usePortfolio() {
  return useQuery({ queryKey: ["portfolio"], queryFn: ({ signal }) => fetchPortfolio(signal), staleTime: 30_000 });
}
