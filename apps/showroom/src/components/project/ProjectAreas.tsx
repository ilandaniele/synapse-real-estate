"use client";

import type { DevelopmentManifest } from "@synapse/contracts";

interface AreaCard {
  id: string;
  name: string;
  imageUrl: string | null;
  description: string | null;
}

export function commonAreas({ amenities, gallery }: DevelopmentManifest): AreaCard[] {
  const fromAmenities = amenities.map((a) => ({ id: a.id, name: a.name, imageUrl: a.imageUrl, description: a.description }));
  const fromGallery = gallery
    .filter((g) => g.unitId === null)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => ({ id: g.id, name: g.title, imageUrl: g.imageUrl, description: null }));
  return [...fromAmenities, ...fromGallery];
}

export function ProjectAreas({ areas }: { areas: AreaCard[] }) {
  return (
    <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3" data-testid="areas-list">
      {areas.map((area) => (
        <li key={area.id} className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          {area.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={area.imageUrl} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover" />
          ) : null}
          <div className="p-4">
            <h3 className="font-semibold">{area.name}</h3>
            {area.description ? <p className="mt-1 text-sm text-slate-700">{area.description}</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
