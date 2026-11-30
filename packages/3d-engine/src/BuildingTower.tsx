"use client";

import { useMemo } from "react";
import { Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import type { Unit } from "@synapse/contracts";
import { floorLabel, type Locale } from "@synapse/domain";
import type { Vec3 } from "./helpers";
import { TOWER_FLOOR_HEIGHT, TOWER_FOOTPRINT, towerFloors } from "./tower";

export interface MasterplanBuilding {
  id: string;
  code: string;
  name: string;
  floors: number;
  markerPosition: Vec3 | null;
}

export interface MasterplanFloor {
  buildingId: string;
  level: number;
}

export interface BuildingTowerProps {
  building: MasterplanBuilding & { markerPosition: Vec3 };
  units: readonly Unit[];
  selectedLevel: number | null;
  onFloorSelect: (floor: MasterplanFloor | null) => void;
  showLabels: boolean;
  locale: Locale;
}

const FLOOR_GAP = 0.25;
const SELECTED_EMISSIVE = "#d9b46a";

/** Stacked floor slabs coloured by availability; a slab or its chip toggles the floor filter. */
export function BuildingTower({ building, units, selectedLevel, onFloorSelect, showLabels, locale }: BuildingTowerProps) {
  const [x, y, z] = building.markerPosition;
  const floors = useMemo(() => towerFloors(units, building, y), [units, building, y]);
  const toggle = (level: number) => onFloorSelect(level === selectedLevel ? null : { buildingId: building.id, level });
  const pick = (level: number) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    toggle(level);
  };

  return (
    <group position={[x, 0, z]} name={`Tower_${building.code}`}>
      {floors.map((floor) => {
        const selected = floor.level === selectedLevel;
        return (
          <mesh key={floor.level} position={[0, floor.centerY, 0]} castShadow receiveShadow onClick={pick(floor.level)}>
            <boxGeometry args={[TOWER_FOOTPRINT, TOWER_FLOOR_HEIGHT - FLOOR_GAP, TOWER_FOOTPRINT]} />
            <meshStandardMaterial color={floor.color} emissive={selected ? SELECTED_EMISSIVE : "#000000"} emissiveIntensity={selected ? 0.6 : 0} roughness={0.6} />
          </mesh>
        );
      })}
      {showLabels ? (
        <Html position={[0, y + TOWER_FLOOR_HEIGHT * building.floors, 0]} zIndexRange={[19, 0]} style={{ pointerEvents: "none" }}>
          <div className="syn-mp-anchor">
            <div className="syn-mp-tower" role="group" aria-label={building.name} style={{ pointerEvents: "auto" }}>
              <span className="syn-mp-tower-name">{building.name}</span>
              {floors.map((floor) => (
                <button
                  key={floor.level}
                  type="button"
                  className="syn-mp-floor"
                  data-testid={`masterplan-floor-${building.code}-${floor.level}`}
                  aria-pressed={floor.level === selectedLevel}
                  disabled={floor.total === 0}
                  onClick={() => toggle(floor.level)}
                >
                  <span className="syn-mp-dot" aria-hidden="true" style={{ background: floor.color }} />
                  {floorLabel(floor.level, locale)}
                  <span className="syn-mp-floor-count">
                    {floor.available}/{floor.total}
                  </span>
                </button>
              ))}
            </div>
            <span className="syn-mp-stem" aria-hidden="true" />
          </div>
        </Html>
      ) : null}
    </group>
  );
}
