import { boxCenter, boxSize, type BoxLike, type CameraGoal, type Vec3 } from "./helpers";

/** Eye height of someone standing on the upper floor, above the villa ground, in meters. */
export const BALCONY_EYE_HEIGHT = 4.6;
/** How far past the facade the eye stands, so the villa's own walls never fill the view. */
const BALCONY_DEPTH = 0.8;
const LOOK_AHEAD = 1;
const SOUTH: readonly [number, number] = [0, 1];

/** First-person view from the facade of a building that faces `outward`, looking horizontally away from it. */
export function balconyView(building: BoxLike, ground: number, outward: Vec3, eyeHeight = BALCONY_EYE_HEIGHT): CameraGoal {
  const length = Math.hypot(outward[0], outward[2]);
  const [dx, dz] = length > 1e-6 ? [outward[0] / length, outward[2] / length] : SOUTH;
  const [cx, , cz] = boxCenter(building);
  const [width, , depth] = boxSize(building);
  const toFacade = Math.min(dx === 0 ? Infinity : width / 2 / Math.abs(dx), dz === 0 ? Infinity : depth / 2 / Math.abs(dz));
  const reach = toFacade + BALCONY_DEPTH;
  const y = ground + eyeHeight;
  return {
    position: [cx + dx * reach, y, cz + dz * reach],
    target: [cx + dx * (reach + LOOK_AHEAD), y, cz + dz * (reach + LOOK_AHEAD)],
    distance: LOOK_AHEAD,
  };
}
