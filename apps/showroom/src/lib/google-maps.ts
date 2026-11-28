export const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ?? "";

const CALLBACK = "__synapseMaps3dReady";
const LOAD_TIMEOUT_MS = 20_000;
let loading: Promise<void> | null = null;

export function maps3dScriptUrl(key: string, callback: string): string {
  const params = new URLSearchParams({ key, v: "beta", libraries: "maps3d", callback });
  return `https://maps.googleapis.com/maps/api/js?${params}`;
}

export function maps3dCenter({ lat, lng }: { lat: number; lng: number }): string {
  return `${lat},${lng},0`;
}

/** Loads the Google Maps 3D library once per page; every call while it loads shares the same promise. */
export function loadMaps3d(key: string): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Google Maps timed out")), LOAD_TIMEOUT_MS);
    (window as unknown as Record<string, () => void>)[CALLBACK] = () => {
      clearTimeout(timer);
      resolve();
    };
    const script = document.createElement("script");
    script.src = maps3dScriptUrl(key, CALLBACK);
    script.async = true;
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error("Google Maps failed to load"));
    };
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}
