import { PHOTO_BLUR_CENTER_FRACTION, PHOTO_BLUR_MIN_CONTRAST_STD } from "./photo-sharpness";

/** Center mean at or below this can be "too dark" when center p95 is also low. */
export const PHOTO_DARK_CENTER_MEAN_MAX = 80;

/** Center luminance p95 below this (on the same 320px sample) → too dark with mean ≤ {@link PHOTO_DARK_CENTER_MEAN_MAX}. */
export const PHOTO_DARK_CENTER_P95_MAX = 90;

/** Border minus center luminance gap that suggests backlighting. */
export const PHOTO_BACKLIT_LUMA_DELTA = 60;

/** Border must be bright enough to call backlight, not just a white wall beside a normal face. */
export const PHOTO_BACKLIT_BORDER_MEAN_MIN = 190;

export type PhotoBrightnessResult = {
  tooDark: boolean;
  backlit: boolean;
  centerMean: number;
  centerStd: number;
  centerP95: number;
  borderMean: number;
};

export function brightnessQualityFlags(
  centerMean: number,
  centerP95: number,
  borderMean: number,
): Pick<PhotoBrightnessResult, "tooDark" | "backlit"> {
  const tooDark =
    centerMean <= PHOTO_DARK_CENTER_MEAN_MAX && centerP95 < PHOTO_DARK_CENTER_P95_MAX;
  const backlit =
    !tooDark &&
    borderMean - centerMean >= PHOTO_BACKLIT_LUMA_DELTA &&
    borderMean >= PHOTO_BACKLIT_BORDER_MEAN_MIN;
  return { tooDark, backlit };
}

function centerCrop(
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } | null {
  const cropW = Math.round(width * PHOTO_BLUR_CENTER_FRACTION);
  const cropH = Math.round(height * PHOTO_BLUR_CENTER_FRACTION);
  if (cropW < 8 || cropH < 8) return null;
  return {
    x: Math.floor((width - cropW) / 2),
    y: Math.floor((height - cropH) / 2),
    width: cropW,
    height: cropH,
  };
}

function luminanceAt(rgba: ArrayLike<number>, w: number, x: number, y: number): number {
  const src = (y * w + x) * 4;
  return (
    0.299 * (rgba[src] ?? 0) +
    0.587 * (rgba[src + 1] ?? 0) +
    0.114 * (rgba[src + 2] ?? 0)
  );
}

function regionStats(
  rgba: ArrayLike<number>,
  w: number,
  h: number,
  region: { x: number; y: number; width: number; height: number },
): { mean: number; std: number } | null {
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = region.y; y < region.y + region.height; y++) {
    for (let x = region.x; x < region.x + region.width; x++) {
      const v = luminanceAt(rgba, w, x, y);
      sum += v;
      sumSq += v * v;
      n++;
    }
  }
  if (n === 0) return null;
  const mean = sum / n;
  const variance = Math.max(0, sumSq / n - mean * mean);
  return { mean, std: Math.sqrt(variance) };
}

/** 95th percentile via a 256-bin luminance histogram (no full sort). */
export function centerLuminanceP95(
  rgba: ArrayLike<number>,
  w: number,
  h: number,
  region: { x: number; y: number; width: number; height: number },
): number | null {
  const bins = new Uint32Array(256);
  let n = 0;
  for (let y = region.y; y < region.y + region.height; y++) {
    for (let x = region.x; x < region.x + region.width; x++) {
      const luma = luminanceAt(rgba, w, x, y);
      const bin = Math.min(255, Math.max(0, Math.round(luma)));
      bins[bin]!++;
      n++;
    }
  }
  if (n === 0) return null;
  const target = Math.ceil(0.95 * n);
  let cum = 0;
  for (let bin = 0; bin < 256; bin++) {
    cum += bins[bin]!;
    if (cum >= target) return bin;
  }
  return 255;
}

/** Mean luminance on the outer 12% frame band. */
function borderMean(rgba: ArrayLike<number>, w: number, h: number): number | null {
  const bandX = Math.max(1, Math.round(w * 0.12));
  const bandY = Math.max(1, Math.round(h * 0.12));
  let sum = 0;
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const onBorder =
        x < bandX || x >= w - bandX || y < bandY || y >= h - bandY;
      if (!onBorder) continue;
      sum += luminanceAt(rgba, w, x, y);
      n++;
    }
  }
  return n > 0 ? sum / n : null;
}

/**
 * Dark / backlight heuristics on the same downscaled sample as blur.
 * Returns null when the frame is too small or flat to judge.
 */
export function scorePhotoBrightness(
  rgba: ArrayLike<number>,
  width: number,
  height: number,
): PhotoBrightnessResult | null {
  if (width < 16 || height < 16) return null;
  const crop = centerCrop(width, height);
  if (!crop) return null;
  const center = regionStats(rgba, width, height, crop);
  const border = borderMean(rgba, width, height);
  const centerP95 = centerLuminanceP95(rgba, width, height, crop);
  if (!center || border == null || centerP95 == null) return null;

  const { tooDark, backlit } = brightnessQualityFlags(center.mean, centerP95, border);

  return {
    tooDark,
    backlit,
    centerMean: center.mean,
    centerStd: center.std,
    centerP95,
    borderMean: border,
  };
}