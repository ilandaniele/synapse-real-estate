import { useQuery } from "@tanstack/react-query";
import { OrganizationPortfolio } from "@synapse/contracts";
import { PORTFOLIO_URL } from "./config";

async function fetchPortfolio(signal: AbortSignal): Promise<OrganizationPortfolio> {
  const res = await fetch(PORTFOLIO_URL, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`portfolio ${res.status}`);
  return OrganizationPortfolio.parse(await res.json());
}

export function usePortfolio() {
  return useQuery({ queryKey: ["portfolio"], queryFn: ({ signal }) => fetchPortfolio(signal), staleTime: 30_000 });
}
