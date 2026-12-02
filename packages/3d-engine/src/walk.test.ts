import { describe, expect, it } from "vitest";
import { clampPitch, joystickInput, keyboardInput, walkStep } from "./walk";

describe("walkStep", () => {
  it("walks toward -Z when looking straight ahead", () => {
    const step = walkStep(0, { forward: 1, strafe: 0 }, 2);
    expect(step.x).toBeCloseTo(0);
    expect(step.z).toBeCloseTo(-2);
  });

  it("walks toward +Z after turning around", () => {
    expect(walkStep(Math.PI, { forward: 1, strafe: 0 }, 1).z).toBeCloseTo(1);
  });

  it("strafes right toward +X", () => {
    const step = walkStep(0, { forward: 0, strafe: 1 }, 1);
    expect(step.x).toBeCloseTo(1);
    expect(step.z).toBeCloseTo(0);
  });

  it("does not move faster on diagonals", () => {
    const step = walkStep(0.7, { forward: 1, strafe: 1 }, 1);
    expect(Math.hypot(step.x, step.z)).toBeCloseTo(1);
  });

  it("stands still without input", () => {
    expect(walkStep(1, { forward: 0, strafe: 0 }, 1)).toEqual({ x: 0, z: 0 });
  });
});

describe("keyboardInput", () => {
  it("combines WASD and arrows", () => {
    expect(keyboardInput(new Set(["KeyW", "KeyA"]))).toEqual({ forward: 1, strafe: -1 });
    expect(keyboardInput(new Set(["ArrowDown", "ArrowRight"]))).toEqual({ forward: -1, strafe: 1 });
  });

  it("cancels opposite keys and ignores the rest", () => {
    expect(keyboardInput(new Set(["KeyW", "KeyS", "KeyQ"]))).toEqual({ forward: 0, strafe: 0 });
  });
});

describe("joystickInput", () => {
  it("maps up to forward and keeps the knob inside the ring", () => {
    const input = joystickInput(0, -100, 50);
    expect(input.forward).toBeCloseTo(1);
    expect(input.knob).toEqual({ x: 0, y: -50 });
  });

  it("scales partial pushes", () => {
    expect(joystickInput(25, 0, 50).strafe).toBeCloseTo(0.5);
  });
});

it("clamps the pitch so the view never flips", () => {
  expect(clampPitch(3)).toBe(1.3);
  expect(clampPitch(-3)).toBe(-1.3);
});
