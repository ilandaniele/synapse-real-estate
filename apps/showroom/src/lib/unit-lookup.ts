import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { UnitDevelopments } from "@synapse/contracts";
import { developmentInUrl, getActiveDevelopment, setActiveDevelopment } from "./active-development";
import { unitDevelopmentsUrl } from "./config";
import { currentOrganization } from "./portfolio";

async function fetchUnitDevelopments(unitSlug: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch(unitDevelopmentsUrl(currentOrganization(), unitSlug), { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`unit lookup ${res.status}`);
  return UnitDevelopments.parse(await res.json()).developments;
}

/**
 * Links shared before they carried `?proyecto=` name only the unit: when it is missing from the active
 * development, switch to the one development that lists it. True while that lookup or switch is pending.
 */
export function useUnitDevelopmentFallback(unitSlug: string, unitFound: boolean): boolean {
  const enabled = !unitFound && developmentInUrl() === null;
  const { data, isPending } = useQuery({
    queryKey: ["unit-developments", unitSlug],
    queryFn: ({ signal }) => fetchUnitDevelopments(unitSlug, signal),
    enabled,
    staleTime: 30_000,
  });
  const target = data?.length === 1 && data[0] !== getActiveDevelopment() ? data[0] : null;
  useEffect(() => {
    if (target) setActiveDevelopment(target);
  }, [target]);
  return enabled && (isPending || target !== null);
}
