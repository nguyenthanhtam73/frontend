"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

import {
  ZERO_JOYSTICK_DRIVE,
  joystickRingPx,
  joystickThumbRadius,
  joystickVector,
  type JoystickDrive,
} from "@/lib/mascot/game/virtual-joystick";

export type { JoystickDrive };

type Props = {
  driveRef: React.MutableRefObject<JoystickDrive>;
  /** Called when the stick is released so motion can flush a final move. */
  onRelease?: () => void;
  className?: string;
  /** Fade out and cancel drag when a friend card covers the corner. */
  hidden?: boolean;
};

/**
 * Fixed bottom-right thumbstick. Writes the live vector into `driveRef` every
 * pointer move; motion hooks read it from the animation loop.
 */
export function BedaVirtualJoystick({ driveRef, onRelease, className, hidden = false }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [thumb, setThumb] = useState({ x: 0, y: 0 });
  const captureId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const ringPx = useRef(joystickRingPx(390));

  const syncRing = useCallback(() => {
    const w = window.innerWidth || 390;
    ringPx.current = joystickRingPx(w);
    rootRef.current?.style.setProperty("--beda-joy-ring", `${ringPx.current}px`);
  }, []);

  useLayoutEffect(() => {
    syncRing();
    window.addEventListener("resize", syncRing);
    return () => window.removeEventListener("resize", syncRing);
  }, [syncRing]);

  const writeDrive = useCallback(
    (sample: { x: number; y: number; magnitude: number }, isActive: boolean) => {
      driveRef.current = { x: sample.x, y: sample.y, magnitude: sample.magnitude, active: isActive };
    },
    [driveRef],
  );

  const reset = useCallback(() => {
    setActive(false);
    setThumb({ x: 0, y: 0 });
    writeDrive(ZERO_JOYSTICK_DRIVE, false);
    captureId.current = null;
    onRelease?.();
  }, [onRelease, writeDrive]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const el = rootRef.current;
      if (!el) return;
      event.preventDefault();
      el.setPointerCapture(event.pointerId);
      captureId.current = event.pointerId;
      const box = el.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      origin.current = { x: cx, y: cy };
      setActive(true);
      const maxR = ringPx.current / 2 - joystickThumbRadius(ringPx.current);
      const sample = joystickVector(event.clientX - cx, event.clientY - cy, maxR);
      setThumb({ x: sample.x * maxR, y: sample.y * maxR });
      writeDrive(sample, true);
    },
    [writeDrive],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (captureId.current !== event.pointerId) return;
      event.preventDefault();
      const { x: cx, y: cy } = origin.current;
      const maxR = ringPx.current / 2 - joystickThumbRadius(ringPx.current);
      const sample = joystickVector(event.clientX - cx, event.clientY - cy, maxR);
      setThumb({ x: sample.x * maxR, y: sample.y * maxR });
      writeDrive(sample, true);
    },
    [writeDrive],
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (captureId.current !== event.pointerId) return;
      const el = rootRef.current;
      el?.releasePointerCapture(event.pointerId);
      reset();
    },
    [reset],
  );

  const onLost = useCallback(() => {
    reset();
  }, [reset]);

  useLayoutEffect(() => {
    if (!hidden) return;
    reset();
  }, [hidden, reset]);

  return (
    <div
      ref={rootRef}
      className={
        hidden
          ? className
            ? `beda-joystick is-hidden ${className}`
            : "beda-joystick is-hidden"
          : className
            ? `beda-joystick ${className}`
            : "beda-joystick"
      }
      data-testid="beda-joystick"
      data-hidden={hidden ? "1" : "0"}
      data-active={active ? "1" : "0"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onLost}
      aria-label="Di chuyển Bé Da"
    >
      <div className="beda-joystick-ring" />
      <div
        className="beda-joystick-thumb"
        style={{ transform: `translate(${thumb.x}px, ${thumb.y}px)` }}
      />
    </div>
  );
}