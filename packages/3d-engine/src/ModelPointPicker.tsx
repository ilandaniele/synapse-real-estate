"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { Bounds, OrbitControls, useGLTF } from "@react-three/drei";
import { isDragGesture, type Vec3 } from "./helpers";
import { markerFromPoint } from "./marker-pick";
import { MasterplanErrorBoundary } from "./MasterplanErrorBoundary";
import { MASTERPLAN_STRINGS } from "./strings";
import { hasWebGL } from "./webgl";

export interface ModelPointPickerProps {
  modelUrl: string;
  value: Vec3 | null;
  onPick: (position: Vec3) => void;
  className?: string;
}

type Status = "loading" | "ready" | "nowebgl";

function PickableModel({ modelUrl, onPick, onReady }: { modelUrl: string; onPick: (position: Vec3) => void; onReady: () => void }) {
  const gltf = useGLTF(modelUrl, false);
  useEffect(onReady, [gltf, onReady]);
  const pick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (!isDragGesture(event.delta)) onPick(markerFromPoint(event.point));
  };
  return (
    <Bounds fit clip margin={1.1}>
      <primitive object={gltf.scene} onClick={pick} />
    </Bounds>
  );
}

/** Orbitable view of a masterplan GLB where a click on any surface reports that point as a label position. */
export function ModelPointPicker({ modelUrl, value, onPick, className }: ModelPointPickerProps) {
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);
  const strings = MASTERPLAN_STRINGS.es;
  const markReady = useCallback(() => setStatus("ready"), []);

  useEffect(() => {
    if (!hasWebGL()) setStatus("nowebgl");
  }, []);

  return (
    <div className={className} style={{ position: "relative", minHeight: 320 }} data-testid="model-picker" data-status={status}>
      {status === "nowebgl" ? (
        <p role="status" style={{ padding: 16 }}>
          Tu navegador no admite WebGL: cargá las coordenadas a mano.
        </p>
      ) : (
        <MasterplanErrorBoundary key={attempt} strings={strings} onRetry={() => setAttempt((n) => n + 1)}>
          <Canvas
            dpr={[1, 2]}
            camera={{ fov: 45, near: 0.5, far: 5000, position: [60, 60, 60] }}
            style={{ position: "absolute", inset: 0 }}
          >
            <ambientLight intensity={1.2} />
            <directionalLight position={[50, 100, 30]} intensity={2} />
            <Suspense fallback={null}>
              <PickableModel modelUrl={modelUrl} onPick={onPick} onReady={markReady} />
            </Suspense>
            {value ? (
              <mesh position={[...value]} data-testid="model-picker-marker">
                <sphereGeometry args={[0.8, 16, 16]} />
                <meshBasicMaterial color="#e11d48" depthTest={false} />
              </mesh>
            ) : null}
            <OrbitControls makeDefault />
          </Canvas>
        </MasterplanErrorBoundary>
      )}
    </div>
  );
}
