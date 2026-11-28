"use client";

import { Html } from "@react-three/drei";
import type { Vec3 } from "./helpers";

export interface MasterplanAmenity {
  id: string;
  name: string;
  markerPosition: Vec3 | null;
}

export interface AmenityLabelProps {
  amenity: MasterplanAmenity & { markerPosition: Vec3 };
  selected: boolean;
  onSelect: (amenityId: string) => void;
}

/** Floating badge over a shared space (pool, gym…); styled apart from the villa labels. */
export function AmenityLabel({ amenity, selected, onSelect }: AmenityLabelProps) {
  const [x, y, z] = amenity.markerPosition;
  return (
    <Html position={[x, y, z]} zIndexRange={[19, 0]} style={{ pointerEvents: "none" }}>
      <div className="syn-mp-anchor">
        <button
          type="button"
          className="syn-mp-label syn-mp-amenity"
          data-testid={`masterplan-amenity-${amenity.id}`}
          aria-label={amenity.name}
          aria-pressed={selected}
          onClick={() => onSelect(amenity.id)}
          style={{ pointerEvents: "auto" }}
        >
          <span className="syn-mp-star" aria-hidden="true">✦</span>
          {amenity.name}
        </button>
        <span className="syn-mp-stem" aria-hidden="true" />
      </div>
    </Html>
  );
}
