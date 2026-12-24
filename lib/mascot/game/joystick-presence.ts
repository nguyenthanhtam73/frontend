/**
 * Throttle lobby/spa `move-to` frames while the virtual stick is held.
 * Server cap: 2 messages per rolling second (`MessagesPerSec` in Go).
 */

/** Minimum gap between joystick move broadcasts while dragging. */
export const JOYSTICK_MOVE_INTERVAL_MS = 650;
/** If release happens within this window after the last move, delay the idle frame. */
export const JOYSTICK_RELEASE_QUIET_MS = 550;
/** Backend rolling window (ms). */
export const PRESENCE_RATE_WINDOW_MS = 1000;
/** Max `move-to` messages allowed in that window. */
export const PRESENCE_MAX_PER_WINDOW = 2;

export function joystickMoveDue(now: number, lastMoveSendAt: number): boolean {
  if (lastMoveSendAt < 0) return true;
  return now - lastMoveSendAt >= JOYSTICK_MOVE_INTERVAL_MS;
}

/** Ms to wait before sending the trailing idle `move-to` after stick release. */
export function joystickReleaseDelay(now: number, lastMoveSendAt: number): number {
  if (lastMoveSendAt < 0) return 0;
  const since = now - lastMoveSendAt;
  if (since >= JOYSTICK_RELEASE_QUIET_MS) return 0;
  return Math.ceil(JOYSTICK_RELEASE_QUIET_MS - since);
}

export type TimedSend = { at: number; kind: "move" | "idle" };

/**
 * Returns true when adding `send` would stay within `PRESENCE_MAX_PER_WINDOW`
 * in any `PRESENCE_RATE_WINDOW_MS` slice (checks the window ending at `send.at`).
 */
export function withinPresenceRateCap(history: readonly TimedSend[], send: TimedSend): boolean {
  const start = send.at - PRESENCE_RATE_WINDOW_MS;
  let count = 0;
  for (const item of history) {
    if (item.at === send.at && item.kind === send.kind) continue;
    if (item.at > send.at) continue;
    if (item.at <= start) continue;
    count += 1;
  }
  return count + 1 <= PRESENCE_MAX_PER_WINDOW;
}

/** Simulate drag move sends + one idle on release; returns all send timestamps. */
export function simulateJoystickPresence(
  dragMs: number,
  releaseAt: number,
  tickMs = 16,
): TimedSend[] {
  const out: TimedSend[] = [];
  let lastMove = -1;
  for (let t = 0; t <= dragMs; t += tickMs) {
    if (joystickMoveDue(t, lastMove)) {
      const send = { at: t, kind: "move" as const };
      out.push(send);
      lastMove = t;
    }
  }
  const idleAt = releaseAt + joystickReleaseDelay(releaseAt, lastMove);
  out.push({ at: idleAt, kind: "idle" });
  return out;
}