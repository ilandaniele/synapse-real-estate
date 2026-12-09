import { useEffect, useState, useSyncExternalStore } from "react";
import { DEVELOPMENT_SLUG } from "./config";

const STORAGE_KEY = "synapse.activeDevelopment";
const DEVELOPMENT_PARAM = "proyecto";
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

/** Swaps one query parameter in the address bar without adding a history entry. */
export function replaceSearchParam(name: string, value: string) {
  const url = new URL(window.location.href);
  if (url.searchParams.get(name) === value) return;
  url.searchParams.set(name, value);
  window.history.replaceState(window.history.state, "", url);
}

export function developmentInUrl(): string | null {
  return new URLSearchParams(window.location.search).get(DEVELOPMENT_PARAM);
}

/** Makes `?proyecto=<slug>` the active development, so a shared link opens its own project; false until applied. */
export function useDevelopmentFromUrl(): boolean {
  const [applied, setApplied] = useState(false);
  useEffect(() => {
    const slug = developmentInUrl();
    if (slug && slug !== getActiveDevelopment()) setActiveDevelopment(slug);
    setApplied(true);
  }, []);
  return applied;
}

/** Puts the development in the address bar so a copied link carries it. */
export function keepDevelopmentInUrl(slug: string) {
  replaceSearchParam(DEVELOPMENT_PARAM, slug);
}
