"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type ElementRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PerspectiveCamera, Vector3, type Camera } from "three";
import {
  computeCameraGoal,
  overviewBox,
  framingDistance,
  boxSize,
  presetDirection,
  type BoxLike,
  type CameraGoal,
  type CameraPreset,
  type Vec3,
  type ViewInsets,
  viewInsets,
} from "./helpers";

export interface CameraRigProps {
  /** Whole model; used for the overview framing and orbit limits. */
  overall: BoxLike;
  /** Box around every villa, framed by the overview on portrait screens. */
  villas: BoxLike | null;
  /** Selected villa box, or `null` to frame the whole model. */
  focus: BoxLike | null;
  preset: CameraPreset;
  /** First-person viewpoint (the balcony view): the camera flies there and only looks around. */
  eye?: CameraGoal | null;
  /** Pixels covered by a panel on the left while the overview is framed. */
  sidePanelWidth?: number;
  /** Pixels covered by a card at the bottom while a unit is framed. */
  bottomPanelHeight?: number;
}

const FLY_RATE = 6;
const EYE_POLAR: readonly [number, number] = [0.9, 2.2];

/** OrbitControls + smooth fly-to for demand-rendered canvases. */
export function CameraRig({ overall, villas, focus, preset, eye = null, sidePanelWidth = 0, bottomPanelHeight = 0 }: CameraRigProps) {
  const controlsRef = useRef<ElementRef<typeof OrbitControls>>(null);
  const goal = useRef<{ target: Vector3; position: Vector3 } | null>(null);
  const initialized = useRef(false);
  const lastPreset = useRef<CameraPreset>(preset);
  const wasEye = useRef(false);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const viewport = useThree((s) => s.size);
  const overview = !focus && !eye;
  const insets = useMemo(
    () => viewInsets({ overview, height: viewport.height, sidePanelWidth, bottomPanelHeight }),
    [overview, viewport.height, sidePanelWidth, bottomPanelHeight],
  );
  const shownInsets = useRef(insets);
  const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  // Read through a ref so a resize (e.g. the mobile address bar) never re-frames the camera on its own.
  const aspectRef = useRef(1);
  aspectRef.current = viewport.height > 0 ? freeAspect(viewport, insets) : 1;

  const fov = camera instanceof PerspectiveCamera ? camera.fov : 45;
  const freeFovRef = useRef(fov);
  freeFovRef.current = freeFov(fov, viewport, insets);
  const overallDistance = framingDistance(boxSize(overall), freeFovRef.current, 1, aspectRef.current);
  const focusSize = focus ? boxSize(focus) : null;
  const minDistance = Math.max(2, (focusSize ? Math.max(...focusSize) : Math.max(...boxSize(overall))) * 0.15);

  const roomyFocus = focus !== null && insets.bottom === 0;
  const framed = focus ?? overviewBox(overall, villas, aspectRef.current);
  const framingKey = boxesKey(focus, framed);
  const eyeKey = eye ? [...eye.position, ...eye.target].join(",") : "";

  // Compute a new goal when the selection, preset or model changes.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (eye) {
      wasEye.current = true;
      goal.current = { target: new Vector3(...eye.target), position: new Vector3(...eye.position) };
      invalidate();
      return;
    }
    const presetChanged = lastPreset.current !== preset || wasEye.current;
    lastPreset.current = preset;
    wasEye.current = false;
    const current = camera.position.clone().sub(controls.target);
    const keepDirection = initialized.current && !presetChanged && current.lengthSq() > 1e-6;
    const direction: Vec3 = keepDirection ? [current.x, Math.max(current.y, 0.2 * current.length()), current.z] : presetDirection(preset);

    const next = computeCameraGoal({
      box: framed,
      fovDeg: freeFovRef.current,
      direction,
      padding: roomyFocus ? 1.9 : 1.08,
      tight: !roomyFocus,
      minDistance: focus ? minDistance * 1.5 : 0,
      aspect: aspectRef.current,
    });
    const target = new Vector3(...next.target);
    const position = new Vector3(...next.position);

    if (!initialized.current) {
      initialized.current = true;
      camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
    } else {
      goal.current = { target, position };
    }
    invalidate();
  }, [camera, framingKey, eyeKey, preset, fov, invalidate, minDistance, insets.bottom]); // eslint-disable-line react-hooks/exhaustive-deps

  // Any manual interaction cancels the fly-to so the user is never fought by the camera.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cancel = () => {
      goal.current = null;
    };
    controls.addEventListener("start", cancel);
    return () => controls.removeEventListener("start", cancel);
  }, []);

  useLayoutEffect(() => {
    shiftView(camera, viewport, shownInsets.current);
    invalidate();
  }, [camera, viewport, insets, invalidate]);

  useFrame((_, delta) => {
    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * FLY_RATE);
    if (shownInsets.current !== insets) {
      shownInsets.current = approachInsets(shownInsets.current, insets, k);
      shiftView(camera, viewport, shownInsets.current);
      invalidate();
    }
    const g = goal.current;
    const controls = controlsRef.current;
    if (!g || !controls) return;
    camera.position.lerp(g.position, k);
    controls.target.lerp(g.target, k);
    controls.update();
    const eps = Math.max(0.01, overallDistance * 1e-4);
    if (camera.position.distanceTo(g.position) < eps && controls.target.distanceTo(g.target) < eps) {
      goal.current = null;
    } else {
      invalidate();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enableZoom={!eye}
      enablePan={!eye}
      minDistance={eye ? eye.distance : minDistance}
      maxDistance={eye ? eye.distance : overallDistance * 1.8}
      minPolarAngle={eye ? EYE_POLAR[0] : 0.05}
      maxPolarAngle={eye ? EYE_POLAR[1] : Math.PI / 2 - 0.04}
      screenSpacePanning={false}
    />
  );
}

interface ViewportSize {
  width: number;
  height: number;
}

function freeAspect({ width, height }: ViewportSize, { left, top, bottom }: ViewInsets): number {
  return (width - left) / Math.max(1, height - top - bottom);
}

/** Vertical angle covered by the part of the canvas between the top and bottom insets. */
function freeFov(fovDeg: number, { height }: ViewportSize, { top, bottom }: ViewInsets): number {
  const free = height > 0 ? Math.max(1, height - top - bottom) / height : 1;
  return (Math.atan(Math.tan((fovDeg * Math.PI) / 360) * free) * 360) / Math.PI;
}

/** Moves `from` a fraction `k` of the way to `to`; returns `to` itself once the rest is under a pixel. */
function approachInsets(from: ViewInsets, to: ViewInsets, k: number): ViewInsets {
  const step = (side: keyof ViewInsets) => from[side] + (to[side] - from[side]) * k;
  const next: ViewInsets = { left: step("left"), top: step("top"), bottom: step("bottom") };
  const arrived = (["left", "top", "bottom"] as const).every((side) => Math.abs(to[side] - next[side]) < 0.5);
  return arrived ? to : next;
}

/** Centres the picture in the space that the insets leave free. */
function shiftView(camera: Camera, { width, height }: ViewportSize, { left, top, bottom }: ViewInsets) {
  if (!(camera instanceof PerspectiveCamera)) return;
  camera.setViewOffset(width, height, -left / 2, (bottom - top) / 2, width, height);
}

/** Stable dependency key for boxes (their object identity changes on every render). */
function boxesKey(focus: BoxLike | null, overall: BoxLike): string {
  const f = focus ? [...focus.min, ...focus.max].join(",") : "none";
  return `${f}|${[...overall.min, ...overall.max].join(",")}`;
}
