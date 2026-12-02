export const EYE_HEIGHT = 1.6;
export const WALK_SPEED = 1.6;
export const RUN_SPEED = 3.2;
export const LOOK_SPEED = 0.004;
export const WALL_DISTANCE = 0.35;
const MAX_PITCH = 1.3;

export interface WalkInput {
  forward: number;
  strafe: number;
}

/** Ground-plane step for a yaw (0 looks toward -Z, like a three.js camera), capped so diagonals are not faster. */
export function walkStep(yaw: number, input: WalkInput, distance: number): { x: number; z: number } {
  const length = Math.hypot(input.forward, input.strafe);
  if (length === 0) return { x: 0, z: 0 };
  const scale = (Math.min(length, 1) / length) * distance;
  const forward = input.forward * scale;
  const strafe = input.strafe * scale;
  return {
    x: -Math.sin(yaw) * forward + Math.cos(yaw) * strafe,
    z: -Math.cos(yaw) * forward - Math.sin(yaw) * strafe,
  };
}

export function clampPitch(pitch: number): number {
  return Math.min(Math.max(pitch, -MAX_PITCH), MAX_PITCH);
}

const KEYS: Record<string, keyof WalkInput | undefined> = {
  KeyW: "forward", ArrowUp: "forward", KeyS: "forward", ArrowDown: "forward",
  KeyD: "strafe", ArrowRight: "strafe", KeyA: "strafe", ArrowLeft: "strafe",
};
const NEGATIVE = new Set(["KeyS", "ArrowDown", "KeyA", "ArrowLeft"]);

/** Movement from the set of pressed key codes. */
export function keyboardInput(pressed: ReadonlySet<string>): WalkInput {
  const input: WalkInput = { forward: 0, strafe: 0 };
  for (const code of pressed) {
    const axis = KEYS[code];
    if (axis) input[axis] += NEGATIVE.has(code) ? -1 : 1;
  }
  return input;
}

/** Joystick knob offset (px from its centre) to movement, with the knob held inside `radius`. */
export function joystickInput(dx: number, dy: number, radius: number): WalkInput & { knob: { x: number; y: number } } {
  const length = Math.hypot(dx, dy);
  const scale = length > radius ? radius / length : 1;
  const knob = { x: dx * scale, y: dy * scale };
  return { forward: -knob.y / radius, strafe: knob.x / radius, knob };
}
