import type { Locale } from "@synapse/domain";
import type { Part } from "./recolor";

export const SWATCHES = [
  { id: "white", hex: "#f2f0ea" },
  { id: "sand", hex: "#cdb897" },
  { id: "gray", hex: "#8a8d8f" },
  { id: "graphite", hex: "#3b3d40" },
  { id: "walnut", hex: "#5a3a22" },
  { id: "terracotta", hex: "#a8553a" },
  { id: "olive", hex: "#6b7148" },
  { id: "blue", hex: "#2f4f6f" },
] as const;

interface MaterialNames {
  parts: Record<Part["id"], string>;
  swatches: Record<(typeof SWATCHES)[number]["id"], string>;
}

export const MATERIAL_NAMES: Record<Locale, MaterialNames> = {
  es: {
    parts: { sofa: "Sillón", armchairs: "Butacas", floor: "Piso", walls: "Paredes y techo", wood: "Muebles y puertas", textiles: "Alfombras y cama" },
    swatches: { white: "Blanco", sand: "Arena", gray: "Gris", graphite: "Grafito", walnut: "Nogal", terracotta: "Terracota", olive: "Oliva", blue: "Azul" },
  },
  en: {
    parts: { sofa: "Sofa", armchairs: "Armchairs", floor: "Floor", walls: "Walls and ceiling", wood: "Furniture and doors", textiles: "Rugs and bedding" },
    swatches: { white: "White", sand: "Sand", gray: "Gray", graphite: "Graphite", walnut: "Walnut", terracotta: "Terracotta", olive: "Olive", blue: "Blue" },
  },
};
