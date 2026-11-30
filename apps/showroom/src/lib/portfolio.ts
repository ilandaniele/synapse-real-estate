import { useQuery } from "@tanstack/react-query";
import { OrganizationPortfolio } from "@synapse/contracts";
import { ORGANIZATION_SLUG, SHOWROOM_BASE_DOMAIN, portfolioUrl } from "./config";
import { organizationFromHost } from "./organization-host";

async function fetchPortfolio(signal: AbortSignal): Promise<OrganizationPortfolio> {
  const organization = organizationFromHost(window.location.host, SHOWROOM_BASE_DOMAIN, ORGANIZATION_SLUG);
  const res = await fetch(portfolioUrl(organization), { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`portfolio ${res.status}`);
  return OrganizationPortfolio.parse(await res.json());
}

export function usePortfolio() {
  return useQuery({ queryKey: ["portfolio"], queryFn: ({ signal }) => fetchPortfolio(signal), staleTime: 30_000 });
}
