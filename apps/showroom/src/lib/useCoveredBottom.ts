import { useCallback, useState } from "react";

/** Height covered by an element anchored to the bottom of its container; keeps the last value while it is hidden. */
export function useCoveredBottom() {
  const [covered, setCovered] = useState(0);
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const container = element.offsetParent;
      if (container) setCovered(container.clientHeight - element.offsetTop);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, covered };
}
