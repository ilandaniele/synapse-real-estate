import { useSyncExternalStore } from "react";
import { DEVELOPMENT_SLUG } from "./config";

const STORAGE_KEY = "synapse.activeDevelopment";
const listeners = new Set<() => void>();

/** The development the visitor picked on /proyectos; the deployment's default until they pick one. */
export function getActiveDevelopment(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || DEVELOPMENT_SLUG;
  } catch {
    return DEVELOPMENT_SLUG;
  }
}

export function setActiveDevelopment(slug: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, slug);
  } catch {
    // Without storage the choice lasts only until the page reloads.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useActiveDevelopment(): string {
  return useSyncExternalStore(subscribe, getActiveDevelopment, () => DEVELOPMENT_SLUG);
}
