/**
 * Screen-space thumbstick math. `dx`/`dy` are pointer delta from the stick centre
 * in CSS pixels. Output axes point up-right in world space (y negative = up).
 */

export const JOYSTICK_DEADZONE = 0.12;
/** @deprecated Use joystick-presence JOYSTICK_MOVE_INTERVAL_MS */
export const JOYSTICK_BROADCAST_MS = 650;
/** Outer ring diameter on narrow phones (CSS px). */
export const JOYSTICK_RING_PHONE_PX = 88;
/** Outer ring diameter on iPad-wide layouts (CSS px). */
export const JOYSTICK_RING_TABLET_PX = 96;

export type JoystickSample = {
  /** Normalized -1…1, up is negative y. */
  x: number;
  y: number;
  /** 0…1 strength after deadzone. */
  magnitude: number;
};

export type JoystickDrive = JoystickSample & {
  active: boolean;
};

export const ZERO_JOYSTICK_DRIVE: JoystickDrive = { x: 0, y: 0, magnitude: 0, active: false };

/** Map pointer offset to a clamped analog vector with circular deadzone. */
export function joystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = JOYSTICK_DEADZONE,
): JoystickSample {
  const radius = Math.max(1, maxRadius);
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(dist, radius);
  if (clamped <= 0 || clamped / radius <= deadzone) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const norm = (clamped - deadzone * radius) / (radius * (1 - deadzone));
  const scale = Math.min(1, norm) / (dist / clamped);
  return {
    x: (dx / dist) * scale,
    y: (dy / dist) * scale,
    magnitude: Math.min(1, norm),
  };
}

/** Ring size for a viewport width (matches CSS breakpoints). */
export function joystickRingPx(viewWidth: number): number {
  return viewWidth >= 768 ? JOYSTICK_RING_TABLET_PX : JOYSTICK_RING_PHONE_PX;
}

export function joystickThumbRadius(ringPx: number): number {
  return ringPx * 0.34;
}