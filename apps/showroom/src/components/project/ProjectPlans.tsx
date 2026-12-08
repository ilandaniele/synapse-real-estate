"use client";

import type { DevelopmentManifest } from "@synapse/contracts";

export function ProjectPlans({ plans }: { plans: DevelopmentManifest["floorPlans"] }) {
  return (
    <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-2">
      {plans.map((plan) => (
        <li key={plan.id}>
          <h3 className="mb-3 font-semibold text-slate-900">{plan.name}</h3>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={plan.imageUrl} alt={plan.name} loading="lazy" className="w-full rounded-xl bg-white object-contain ring-1 ring-slate-200" />
        </li>
      ))}
    </ul>
  );
}
