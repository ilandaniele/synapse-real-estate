"use client";

import { useProgress } from "@react-three/drei";
import { Canvas, invalidate } from "@react-three/fiber";
import type { Locale } from "@synapse/domain";
import { Suspense, useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { MasterplanErrorBoundary } from "./MasterplanErrorBoundary";
import { SkyLighting } from "./SkyLighting";
import { WALK_STRINGS } from "./strings";
import { LOOK_SPEED, clampPitch } from "./walk";
import type { WalkControls } from "./WalkControls";
import { WalkJoystick } from "./WalkJoystick";
import { WalkScene } from "./WalkScene";

const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);
const GARDEN_YAW = Math.PI;

export interface VillaWalkProps {
  modelUrl: string;
  locale: Locale;
  className?: string;
}

function isTyping(event: KeyboardEvent): boolean {
  return event.target instanceof HTMLElement && event.target.closest("input, textarea, select") !== null;
}

function useKeyboard(controls: WalkControls) {
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (!MOVE_KEYS.has(event.code) || isTyping(event)) return;
      event.preventDefault();
      controls.keys.add(event.code);
      invalidate();
    };
    const up = (event: KeyboardEvent) => controls.keys.delete(event.code);
    const clear = () => controls.keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [controls]);
}

function LoadingLabel({ text }: { text: (percent: number) => string }) {
  const { progress } = useProgress();
  return (
    <div role="status" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#0f172a", font: "600 14px system-ui, sans-serif", pointerEvents: "none" }}>
      {text(Math.round(progress))}
    </div>
  );
}

/** First-person walk through a unit's exported GLB: drag to look, keyboard or joystick to move. */
export function VillaWalk({ modelUrl, locale, className }: VillaWalkProps) {
  const strings = WALK_STRINGS[locale];
  const controls = useRef<WalkControls>({ keys: new Set(), stick: { forward: 0, strafe: 0 }, yaw: GARDEN_YAW, pitch: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const handleReady = useCallback(() => setReady(true), []);
  useKeyboard(controls.current);

  const look = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const state = controls.current;
    state.yaw -= (event.clientX - drag.current.x) * LOOK_SPEED;
    state.pitch = clampPitch(state.pitch - (event.clientY - drag.current.y) * LOOK_SPEED);
    drag.current = { x: event.clientX, y: event.clientY };
    invalidate();
  };
  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div
      className={className}
      data-testid="villa-walk"
      data-ready={ready}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerMove={look}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #9cc4ea 0%, #dbe9f5 60%, #c9c2b0 100%)", touchAction: "none", cursor: "grab" }}
    >
      <MasterplanErrorBoundary key={retryKey} onRetry={() => setRetryKey((key) => key + 1)} strings={strings}>
        <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 70, near: 0.05, far: 400 }} gl={{ antialias: true, alpha: true }} style={{ position: "absolute", inset: 0 }}>
          <SkyLighting hemisphereIntensity={0.9} environmentIntensity={0.7} />
          <directionalLight position={[18, 30, 12]} intensity={1.6} color="#fff4e0" />
          <Suspense fallback={null}>
            <WalkScene modelUrl={modelUrl} controls={controls} onReady={handleReady} />
          </Suspense>
        </Canvas>
        {ready ? null : <LoadingLabel text={strings.loading} />}
      </MasterplanErrorBoundary>
      <p
        style={{ position: "absolute", left: 0, right: 0, top: 120, width: "fit-content", margin: "0 auto", padding: "6px 12px", borderRadius: 999, background: "rgba(15, 23, 42, 0.55)", color: "#fff", font: "500 13px system-ui, sans-serif", maxWidth: "calc(100% - 140px)", textAlign: "center", pointerEvents: "none", userSelect: "none" }}
      >
        {strings.hint}
      </p>
      <WalkJoystick controls={controls} label={strings.joystick} />
    </div>
  );
}
