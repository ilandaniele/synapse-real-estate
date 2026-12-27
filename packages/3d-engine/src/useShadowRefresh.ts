import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { useContextRestores } from "./useContextRestores";

/**
 * Redraws the shadow map only when the calling component renders, instead of on every frame: in a still scene
 * a moving camera does not change the shadows.
 */
export function useShadowRefresh() {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  useContextRestores();

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  });
}
