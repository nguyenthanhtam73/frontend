/**
 * Soft radial ground contact under Bé Da — DOM/CSS tokens and Pixi paint.
 * Avoid harsh solid black ovals, especially in dark mode.
 */

export const GROUND_SHADOW_CSS_LIGHT =
  "radial-gradient(ellipse 100% 100% at 50% 50%, rgba(88, 62, 48, 0.34) 0%, rgba(88, 62, 48, 0.14) 42%, rgba(88, 62, 48, 0) 72%)";

export const GROUND_SHADOW_CSS_DARK =
  "radial-gradient(ellipse 100% 100% at 50% 50%, rgba(36, 48, 42, 0.28) 0%, rgba(24, 32, 28, 0.12) 45%, rgba(16, 20, 18, 0) 74%)";

export const GROUND_SHADOW_CSS_LOBBY_LIGHT =
  "radial-gradient(ellipse 100% 100% at 50% 50%, rgba(52, 86, 68, 0.38) 0%, rgba(52, 86, 68, 0.16) 44%, rgba(52, 86, 68, 0) 72%)";

export const GROUND_SHADOW_CSS_LOBBY_DARK =
  "radial-gradient(ellipse 100% 100% at 50% 50%, rgba(32, 44, 38, 0.3) 0%, rgba(24, 34, 30, 0.12) 46%, rgba(18, 24, 22, 0) 74%)";

type ShadowLayer = { sx: number; sy: number; alpha: number; color: number };

const LIGHT_LAYERS: readonly ShadowLayer[] = [
  { sx: 1, sy: 1, alpha: 0.11, color: 0x5a4038 },
  { sx: 0.78, sy: 0.85, alpha: 0.15, color: 0x6a5048 },
  { sx: 0.52, sy: 0.68, alpha: 0.08, color: 0x7a6058 },
];

const DARK_LAYERS: readonly ShadowLayer[] = [
  { sx: 1, sy: 1, alpha: 0.09, color: 0x1a181c },
  { sx: 0.76, sy: 0.84, alpha: 0.14, color: 0x242028 },
  { sx: 0.5, sy: 0.66, alpha: 0.06, color: 0x2e2c32 },
];

/** Half height of the Pixi ground shadow, as a share of the drawn body. */
export const GROUND_SHADOW_RY = 0.036;

/** Pixi {@link Graphics} fill — layered ellipses read as a soft feathered blob. */
export function paintSoftGroundShadow(
  shadow: { clear: () => void; ellipse: (x: number, y: number, rx: number, ry: number) => void; fill: (style: { color: number; alpha: number }) => void },
  width: number,
  bodyHeight: number,
  night = false,
): void {
  shadow.clear();
  const baseRx = width * 0.26;
  const baseRy = bodyHeight * GROUND_SHADOW_RY;
  const layers = night ? DARK_LAYERS : LIGHT_LAYERS;
  for (const layer of layers) {
    shadow.ellipse(0, 0, baseRx * layer.sx, baseRy * layer.sy);
    shadow.fill({ color: layer.color, alpha: layer.alpha });
  }
}