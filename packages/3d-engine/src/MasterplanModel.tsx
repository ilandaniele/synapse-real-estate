"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { Bvh, Line, useGLTF } from "@react-three/drei";
import type { Unit } from "@synapse/contracts";
import { STATUS_LABELS, STATUS_META, buildMeshIndex, type Locale } from "@synapse/domain";
import { balconyView } from "./balcony";
import { CameraRig } from "./CameraRig";
import type { Daylight } from "./daylight";
import { SkyLighting } from "./SkyLighting";
import {
  boxCenter,
  computeUnitVisual,
  defaultLabelPosition,
  filterOpacity,
  isDragGesture,
  pickUnitFromHits,
  unionBox,
  type CameraPreset,
  type ObjectLike,
  type Vec3,
} from "./helpers";
import { applyUnitVisual, prepareModel, setCutaway, setInteriorGlow, type PreparedModel } from "./scene-prep";
import { AmenityLabel, type MasterplanAmenity } from "./AmenityLabel";
import { BuildingTower, type MasterplanBuilding, type MasterplanFloor } from "./BuildingTower";
import { towerFloorView } from "./tower";
import { UnitLabel } from "./UnitLabel";
import { MASTERPLAN_STRINGS } from "./strings";
import { useShadowRefresh } from "./useShadowRefresh";
import { VillaInteriors, interiorsUrl } from "./VillaInteriors";

export interface MasterplanModelProps {
  modelUrl: string;
  units: Unit[];
  selectedUnitId: string | null;
  hoveredUnitId: string | null;
  onSelect: (unitId: string | null) => void;
  onHover: (unitId: string | null) => void;
  filterMatch?: (unitId: string) => boolean;
  showLabels: boolean;
  cameraPreset: CameraPreset;
  onReady: () => void;
  locale: Locale;
  daylight: Daylight;
  amenities: MasterplanAmenity[];
  selectedAmenityId: string | null;
  onAmenitySelect: (amenityId: string) => void;
  buildings: MasterplanBuilding[];
  selectedFloor: MasterplanFloor | null;
  onFloorSelect: (floor: MasterplanFloor | null) => void;
  cutawayUnitId: string | null;
  balconyUnitId: string | null;
  sidePanelWidth: number;
  bottomPanelHeight: number;
}

/** Everything that lives inside the R3F canvas: model, picking, highlight, labels, lights, camera. */
export function MasterplanModel({
  modelUrl,
  units,
  selectedUnitId,
  hoveredUnitId,
  onSelect,
  onHover,
  filterMatch,
  showLabels,
  cameraPreset,
  onReady,
  locale,
  daylight,
  amenities,
  selectedAmenityId,
  onAmenitySelect,
  buildings,
  selectedFloor,
  onFloorSelect,
  cutawayUnitId,
  balconyUnitId,
  sidePanelWidth,
  bottomPanelHeight,
}: MasterplanModelProps) {
  // Draco decoders live on a CDN by default; the showroom must not fetch anything remote.
  const gltf = useGLTF(modelUrl, false);
  const invalidate = useThree((s) => s.invalidate);
  const dom = useThree((s) => s.gl.domElement);
  useShadowRefresh();

  // Consumers usually pass a fresh `units` array on every render: key the heavy work on content.
  const unitsRef = useRef(units);
  unitsRef.current = units;
  const meshKey = units.map((u) => `${u.id}:${u.meshNames.join("|")}`).join(";");
  const statusKey = units.map((u) => `${u.id}:${u.status}`).join(";");

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const prepared = useMemo(() => prepareModel(gltf.scene, unitsRef.current), [gltf.scene, meshKey]);
  useEffect(() => () => prepared.dispose(), [prepared]);
  const interiorsFile = interiorsUrl(modelUrl, gltf.scene.userData);
  const [furnished, setFurnished] = useState<PreparedModel | null>(null);
  const cutNode = cutawayUnitId ? prepared.units.get(cutawayUnitId) : undefined;
  useEffect(() => {
    onReady();
    invalidate();
  }, [prepared, onReady, invalidate]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const meshIndex = useMemo(() => buildMeshIndex(unitsRef.current.map((u) => ({ unitId: u.id, meshNames: u.meshNames }))), [meshKey]);

  // Night glow first, then status tint + selected/hovered highlight + filter fade. Mutates only cloned materials.
  useEffect(() => {
    setInteriorGlow(prepared, daylight.interiorGlow);
    for (const unit of units) {
      const node = prepared.units.get(unit.id);
      if (!node) continue;
      const visual = computeUnitVisual({
        selected: unit.id === selectedUnitId,
        hovered: unit.id === hoveredUnitId,
        filterOpacity: filterOpacity(unit.id, filterMatch),
      });
      applyUnitVisual(node, unit.status, visual, prepared.base);
    }
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepared, statusKey, selectedUnitId, hoveredUnitId, filterMatch, daylight.interiorGlow, invalidate, furnished]);

  useEffect(() => {
    setCutaway(prepared, cutawayUnitId);
    invalidate();
  }, [prepared, cutawayUnitId, invalidate, furnished]);

  useEffect(() => {
    dom.style.cursor = hoveredUnitId ? "pointer" : "";
    return () => {
      dom.style.cursor = "";
    };
  }, [dom, hoveredUnitId]);

  const lastHover = useRef<string | null>(null);
  useEffect(() => {
    lastHover.current = hoveredUnitId;
  }, [hoveredUnitId]);

  const unitFromEvent = (e: ThreeEvent<MouseEvent | PointerEvent>): string | null =>
    pickUnitFromHits(e.intersections as ReadonlyArray<{ object: ObjectLike }>, meshIndex);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (isDragGesture(e.delta)) return;
    e.stopPropagation();
    onSelect(unitFromEvent(e));
  };
  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const id = unitFromEvent(e);
    if (id !== lastHover.current) {
      lastHover.current = id;
      onHover(id);
    }
  };
  const handleOut = () => {
    if (lastHover.current !== null) {
      lastHover.current = null;
      onHover(null);
    }
  };

  const { bounds } = prepared;
  const villasBox = useMemo(() => unionBox([...prepared.units.values()].map((node) => node.box)), [prepared]);
  const reach = Math.max(
    Math.abs(bounds.min[0]),
    Math.abs(bounds.max[0]),
    Math.abs(bounds.min[2]),
    Math.abs(bounds.max[2]),
  ) * 1.2;
  const sunDistance = Math.max(reach * 1.4, 25);
  const [sunX, sunY, sunZ] = daylight.sunDirection;
  const sunPosition: Vec3 = [sunX * sunDistance, sunY * sunDistance, sunZ * sunDistance];
  const selectedNode = selectedUnitId ? prepared.units.get(selectedUnitId) : undefined;
  const selectedUnit = selectedUnitId ? units.find((u) => u.id === selectedUnitId) : undefined;

  const eye = useMemo(() => {
    if (!balconyUnitId) return null;
    const [cx, , cz] = boxCenter(villasBox ?? bounds);
    const node = prepared.units.get(balconyUnitId);
    if (node) {
      const [vx, , vz] = boxCenter(node.box);
      return balconyView(node.building, node.ground, [vx - cx, 0, vz - cz]);
    }
    const unit = unitsRef.current.find((u) => u.id === balconyUnitId);
    const tower = unit ? buildings.find((b) => b.id === unit.buildingId)?.markerPosition : null;
    if (!unit || !tower || unit.floorLevel === null) return null;
    return towerFloorView(tower, unit.floorLevel, [tower[0] - cx, 0, tower[2] - cz]);
  }, [prepared, balconyUnitId, villasBox, bounds, buildings]);

  const outline = useMemo(() => {
    if (!selectedNode) return null;
    const { min, max } = selectedNode.box;
    const pad = Math.max(max[0] - min[0], max[2] - min[2]) * 0.03;
    const y = min[1] + 0.2;
    return [
      [min[0] - pad, y, min[2] - pad],
      [max[0] + pad, y, min[2] - pad],
      [max[0] + pad, y, max[2] + pad],
      [min[0] - pad, y, max[2] + pad],
      [min[0] - pad, y, min[2] - pad],
    ] as [number, number, number][];
  }, [selectedNode]);

  return (
    <>
      <SkyLighting hemisphereIntensity={daylight.hemisphereIntensity} environmentIntensity={daylight.environmentIntensity} />
      <directionalLight
        castShadow
        intensity={daylight.sunIntensity}
        color={daylight.sunColor}
        position={sunPosition}
        shadow-mapSize={[4096, 4096]}
        shadow-radius={4}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-near={1}
        shadow-camera-far={reach * 4}
        shadow-bias={-0.0004}
      />

      <Bvh firstHitOnly key={prepared.root.uuid}>
        <primitive object={prepared.root} onClick={handleClick} onPointerMove={handleMove} onPointerOut={handleOut} />
      </Bvh>

      {interiorsFile && cutNode && furnished !== prepared ? (
        <VillaInteriors
          url={interiorsFile}
          model={prepared}
          onAttached={setFurnished}
          loadingLabel={MASTERPLAN_STRINGS[locale].loadingInteriors}
          labelPosition={boxCenter(cutNode.building)}
        />
      ) : null}

      {outline && selectedUnit ? (
        <Line
          points={outline}
          color={STATUS_META[selectedUnit.status].color}
          lineWidth={4}
          depthTest={false}
          renderOrder={10}
        />
      ) : null}

      {showLabels
        ? units.map((unit) => {
            const node = prepared.units.get(unit.id);
            const position: Vec3 | null = unit.labelPosition ?? (node ? defaultLabelPosition(node.box) : null);
            if (!position) return null;
            return (
              <UnitLabel
                key={unit.id}
                unit={unit}
                position={position}
                statusLabel={STATUS_LABELS[locale][unit.status]}
                selected={unit.id === selectedUnitId}
                faded={filterOpacity(unit.id, filterMatch) < 1}
                onSelect={onSelect}
                onHover={onHover}
              />
            );
          })
        : null}

      {showLabels
        ? amenities.map(({ markerPosition, ...amenity }) =>
            markerPosition ? (
              <AmenityLabel
                key={amenity.id}
                amenity={{ ...amenity, markerPosition }}
                selected={amenity.id === selectedAmenityId}
                onSelect={onAmenitySelect}
              />
            ) : null,
          )
        : null}

      {buildings.map(({ markerPosition, ...building }) =>
        markerPosition ? (
          <BuildingTower
            key={building.id}
            building={{ ...building, markerPosition }}
            units={units}
            selectedLevel={selectedFloor?.buildingId === building.id ? selectedFloor.level : null}
            onFloorSelect={onFloorSelect}
            showLabels={showLabels}
            locale={locale}
          />
        ) : null,
      )}

      <CameraRig overall={bounds} villas={villasBox} focus={selectedNode ? selectedNode.box : null} preset={cameraPreset} eye={eye} sidePanelWidth={sidePanelWidth} bottomPanelHeight={bottomPanelHeight} />
    </>
  );
}
