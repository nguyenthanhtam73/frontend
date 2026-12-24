/** Camera follow rules for Sảnh chung (lobby). */

/** Tap-to-walk must not pull the camera back onto Bé Da. */
export function lobbyFollowOnWalkTap(): boolean {
  return false;
}

/** While the joystick is active, keep Bé Da comfortably in view. */
export function lobbyFollowOnJoystick(stickActive: boolean): boolean {
  return stickActive;
}

/** Pixi viewport follow plugin: same rule as tap-to-walk. */
export function pixiResumeFollowOnWalkTap(): boolean {
  return false;
}

export function pixiResumeFollowOnJoystick(stickActive: boolean): boolean {
  return stickActive;
}