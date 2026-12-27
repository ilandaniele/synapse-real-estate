"use client";

import { Bvh, useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Raycaster, Vector3 } from "three";
import { EYE_HEIGHT, RUN_SPEED, WALK_SPEED, WALL_DISTANCE, keyboardInput, walkStep, type WalkInput } from "./walk";
import type { WalkControls } from "./WalkControls";

const BODY_HEIGHTS = [0.4, 1.2];
const MAX_STEP_UP = 0.3;
const MAX_FRAME = 0.1;
const FLOOR_SEARCH = 6;
const DOWN = new Vector3(0, -1, 0);

function combined(controls: WalkControls): WalkInput {
  const keys = keyboardInput(controls.keys);
  return { forward: keys.forward + controls.stick.forward, strafe: keys.strafe + controls.stick.strafe };
}

function running(controls: WalkControls): boolean {
  return controls.keys.has("ShiftLeft") || controls.keys.has("ShiftRight");
}

/** Moves a first-person camera through the villa GLB, sliding along walls and following the floor. */
export function WalkScene({ modelUrl, controls, onReady }: { modelUrl: string; controls: RefObject<WalkControls>; onReady: () => void }) {
  const { scene } = useGLTF(modelUrl, false);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const raycaster = useMemo(() => new Raycaster(), []);
  const origin = useMemo(() => new Vector3(), []);
  const direction = useMemo(() => new Vector3(), []);
  const floorY = useRef(0);
  const moving = useRef(false);

  useLayoutEffect(() => {
    scene.updateMatrixWorld(true);
    const start = scene.getObjectByName("Inicio")?.getWorldPosition(new Vector3()) ?? new Vector3(0, EYE_HEIGHT, 0);
    camera.position.copy(start);
    floorY.current = start.y - EYE_HEIGHT;
    onReady();
    invalidate();
  }, [scene, camera, onReady, invalidate]);

  const firstHit = (far: number) => {
    raycaster.set(origin, direction);
    raycaster.far = far;
    return raycaster.intersectObject(scene, true)[0];
  };

  const blocked = (x: number, z: number, dx: number, dz: number) => {
    const distance = Math.hypot(dx, dz);
    direction.set(dx / distance, 0, dz / distance);
    return BODY_HEIGHTS.some((height) => {
      origin.set(x, floorY.current + height, z);
      return firstHit(distance + WALL_DISTANCE) !== undefined;
    });
  };

  const floorAt = (x: number, z: number) => {
    origin.set(x, floorY.current + MAX_STEP_UP + 0.2, z);
    direction.copy(DOWN);
    return firstHit(FLOOR_SEARCH)?.point.y;
  };

  useFrame((_, delta) => {
    const state = controls.current;
    camera.rotation.set(state.pitch, state.yaw, 0, "YXZ");
    const input = combined(state);
    const speed = running(state) ? RUN_SPEED : WALK_SPEED;
    // Frames are drawn on demand, so the first `delta` of a walk also counts the time spent standing still.
    const elapsed = moving.current ? Math.min(delta, MAX_FRAME) : 0;
    moving.current = input.forward !== 0 || input.strafe !== 0;
    if (moving.current) invalidate();
    const step = walkStep(state.yaw, input, speed * elapsed);
    for (const [dx, dz] of [[step.x, 0], [0, step.z]] as const) {
      if (dx === 0 && dz === 0) continue;
      const { x, z } = camera.position;
      if (blocked(x, z, dx, dz)) continue;
      const floor = floorAt(x + dx, z + dz);
      if (floor === undefined || floor > floorY.current + MAX_STEP_UP) continue;
      camera.position.x += dx;
      camera.position.z += dz;
      floorY.current = floor;
    }
    camera.position.y = floorY.current + EYE_HEIGHT;
  });

  return (
    <Bvh firstHitOnly>
      <primitive object={scene} />
    </Bvh>
  );
}
