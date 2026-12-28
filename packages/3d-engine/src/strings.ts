import type { Locale } from "@synapse/domain";

export interface MasterplanStrings {
  loading: (percent: number) => string;
  loadError: string;
  retry: string;
  noWebGL: string;
  unitList: string;
  loadingInteriors: string;
}

export const MASTERPLAN_STRINGS: Record<Locale, MasterplanStrings> = {
  es: {
    loading: (percent) => `Cargando masterplan ${percent}%`,
    loadError: "No se pudo cargar el masterplan",
    retry: "Reintentar",
    noWebGL: "Tu navegador no admite WebGL. Elige una unidad de la lista:",
    unitList: "Unidades del masterplan",
    loadingInteriors: "Cargando interiores…",
  },
  en: {
    loading: (percent) => `Loading masterplan ${percent}%`,
    loadError: "The masterplan could not be loaded",
    retry: "Try again",
    noWebGL: "Your browser does not support WebGL. Choose a unit from the list:",
    unitList: "Masterplan units",
    loadingInteriors: "Loading interiors…",
  },
};

export interface WalkStrings {
  loading: (percent: number) => string;
  loadError: string;
  retry: string;
  hint: string;
  joystick: string;
}

export const WALK_STRINGS: Record<Locale, WalkStrings> = {
  es: {
    loading: (percent) => `Cargando la villa ${percent}%`,
    loadError: "No se pudo cargar el modelo 3D",
    retry: "Reintentar",
    hint: "Arrastrá para mirar · WASD, flechas o joystick para caminar",
    joystick: "Joystick para caminar",
  },
  en: {
    loading: (percent) => `Loading the villa ${percent}%`,
    loadError: "The 3D model could not be loaded",
    retry: "Try again",
    hint: "Drag to look around · WASD, arrows or joystick to walk",
    joystick: "Walking joystick",
  },
};
