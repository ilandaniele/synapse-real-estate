import type { WalkInput } from "./walk";

export interface WalkControls {
  keys: Set<string>;
  stick: WalkInput;
  yaw: number;
  pitch: number;
}
