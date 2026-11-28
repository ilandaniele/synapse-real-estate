import { add, block, type Parts } from "./parts";

/** Ground-floor rectangle of a villa volume, in the villa's local frame. */
export interface Footprint {
  x: number;
  z: number;
  w: number;
  d: number;
  floor: number;
}

const INSET = 0.15;
const WALL = 0.12;
const WALL_HEIGHT = 2.8;
const DOOR = 0.9;
const ROOM_LENGTH = 5;

/** Floor, partitions with a door gap and one piece of furniture per room, shown in the roofless view. */
export function interiorParts(footprints: readonly Footprint[]): Parts {
  const parts: Parts = {};
  for (const f of footprints) {
    add(parts, "Floor_Oak", block(f.x, f.floor + 0.02, f.z, f.w - 2 * INSET, 0.04, f.d - 2 * INSET));
    const alongX = f.w >= f.d;
    const long = alongX ? f.w : f.d;
    const short = (alongX ? f.d : f.w) - 2 * INSET;
    const rooms = Math.max(1, Math.round(long / ROOM_LENGTH));
    const step = long / rooms;
    const segment = (short - DOOR) / 2;
    for (let i = 0; i < rooms; i++) {
      const at = -long / 2 + step * (i + 0.5);
      add(parts, "Fabric_Canvas", alongX ? block(f.x + at, f.floor, f.z - short / 4, 1.8, 0.5, 1.4) : block(f.x - short / 4, f.floor, f.z + at, 1.4, 0.5, 1.8));
      if (i === 0) continue;
      const wallAt = -long / 2 + step * i;
      for (const side of [-1, 1]) {
        const offset = side * (DOOR + segment) / 2;
        add(parts, "Interior_Wall", alongX ? block(f.x + wallAt, f.floor, f.z + offset, WALL, WALL_HEIGHT, segment) : block(f.x + offset, f.floor, f.z + wallAt, segment, WALL_HEIGHT, WALL));
      }
    }
  }
  return parts;
}
