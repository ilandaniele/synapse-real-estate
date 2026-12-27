"use client";

import { invalidate } from "@react-three/fiber";
import { useRef, useState, type PointerEvent, type RefObject } from "react";
import { joystickInput } from "./walk";
import type { WalkControls } from "./WalkControls";

const RADIUS = 44;
const KNOB = 44;

/** On-screen stick: pushing it up walks forward, sideways strafes. */
export function WalkJoystick({ controls, label }: { controls: RefObject<WalkControls>; label: string }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [held, setHeld] = useState(false);
  const center = useRef<{ x: number; y: number } | null>(null);

  const move = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (!center.current) return;
    const input = joystickInput(event.clientX - center.current.x, event.clientY - center.current.y, RADIUS);
    controls.current.stick = { forward: input.forward, strafe: input.strafe };
    invalidate();
    setKnob(input.knob);
  };
  const release = () => {
    center.current = null;
    controls.current.stick = { forward: 0, strafe: 0 };
    setKnob({ x: 0, y: 0 });
    setHeld(false);
  };

  return (
    <div
      role="application"
      aria-label={label}
      data-testid="walk-joystick"
      onPointerDown={(event) => {
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        const box = event.currentTarget.getBoundingClientRect();
        center.current = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        setHeld(true);
        move(event);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      style={{
        position: "absolute",
        left: 20,
        bottom: "calc(20px + env(safe-area-inset-bottom, 0px))",
        width: RADIUS * 2 + KNOB,
        height: RADIUS * 2 + KNOB,
        borderRadius: "50%",
        background: "rgba(15, 23, 42, 0.28)",
        border: "1px solid rgba(255, 255, 255, 0.35)",
        backdropFilter: "blur(6px)",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: KNOB,
          height: KNOB,
          marginLeft: -KNOB / 2,
          marginTop: -KNOB / 2,
          borderRadius: "50%",
          background: "rgba(255, 255, 255, 0.85)",
          transform: `translate(${knob.x}px, ${knob.y}px) scale(${held ? 0.94 : 1})`,
          transition: held ? "none" : "transform 160ms ease-out",
        }}
      />
    </div>
  );
}
