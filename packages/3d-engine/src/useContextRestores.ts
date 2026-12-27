import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";

/** How many times the browser gave the WebGL context back, which returns without what was rendered to textures. */
export function useContextRestores(): number {
  const canvas = useThree((state) => state.gl.domElement);
  const [restores, setRestores] = useState(0);

  useEffect(() => {
    const count = () => setRestores((previous) => previous + 1);
    canvas.addEventListener("webglcontextrestored", count);
    return () => canvas.removeEventListener("webglcontextrestored", count);
  }, [canvas]);

  return restores;
}
