import { getEventListeners } from "node:events";
import { describe, expect, it } from "vitest";
import { pause } from "../src/pause";

describe("pause", () => {
  it("leaves no listener on the signal, so a polling loop does not grow", async () => {
    const { signal } = new AbortController();
    for (let i = 0; i < 20; i++) await pause(1, signal);
    expect(getEventListeners(signal, "abort")).toHaveLength(0);
  });

  it("ends early when the signal aborts", async () => {
    const controller = new AbortController();
    const waiting = pause(60_000, controller.signal);
    controller.abort();
    await expect(waiting).resolves.toBeUndefined();
    await expect(pause(60_000, controller.signal)).resolves.toBeUndefined();
  });
});
