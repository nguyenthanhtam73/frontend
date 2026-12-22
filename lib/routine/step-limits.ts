/**
 * Structural routine step bounds — keep in sync with POST /api/v1/routines validation
 * (same rules as /routine save and manual_edit).
 */
export const ROUTINE_MIN_STEPS_TOTAL = 1;
/** Max steps in one session (morning or evening). */
export const ROUTINE_MAX_STEPS_PER_SESSION = 12;