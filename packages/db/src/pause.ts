import { setTimeout as sleep } from "node:timers/promises";

/** Waits `ms`, or less when `signal` aborts. Unlike a hand-made listener, it leaves nothing attached to the signal. */
export const pause = (ms: number, signal: AbortSignal): Promise<void> => sleep(ms, undefined, { signal }).catch(() => undefined);
