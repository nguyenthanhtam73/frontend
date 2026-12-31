import { PHOTO_BLUR_CENTER_FRACTION, PHOTO_BLUR_MIN_CONTRAST_STD } from "./photo-sharpness";

/** Center mean at or below this can be "too dark" when texture is also flat. */
export const PHOTO_DARK_CENTER_MEAN_MAX = 52;

/**
 * Well-lit deep skin can sit well below typical means but still has enough
 * local contrast to judge — do not treat as underexposed.
 */
export const PHOTO_DEEP_SKIN_MIN_STD = 12;

/** Border minus center luminance gap that suggests backlighting. */
export const PHOTO_BACKLIT_LUMA_DELTA = 38;

/** Border must be bright enough to call backlight, not just a white wall beside a normal face. */
export const PHOTO_BACKLIT_BORDER_MEAN_MIN = 140;

export type PhotoBrightnessResult = {
  tooDark: boolean;
  backlit: boolean;
  centerMean: number;
  centerStd: number;
  borderMean: number;
};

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
  if (!center || border == null) return null;

  if (center.std < PHOTO_BLUR_MIN_CONTRAST_STD) {
    const tooDark = center.mean <= PHOTO_DARK_CENTER_MEAN_MAX;
    const backlit =
      !tooDark &&
      border - center.mean >= PHOTO_BACKLIT_LUMA_DELTA &&
      border >= PHOTO_BACKLIT_BORDER_MEAN_MIN;
    return {
      tooDark,
      backlit,
      centerMean: center.mean,
      centerStd: center.std,
      borderMean: border,
    };
  }

  const wellLitDeep =
    center.mean <= PHOTO_DARK_CENTER_MEAN_MAX + 28 &&
    center.std >= PHOTO_DEEP_SKIN_MIN_STD;

  const tooDark =
    center.mean <= PHOTO_DARK_CENTER_MEAN_MAX && !wellLitDeep;

  const backlit =
    !tooDark &&
    border - center.mean >= PHOTO_BACKLIT_LUMA_DELTA &&
    border >= PHOTO_BACKLIT_BORDER_MEAN_MIN;

  return {
    tooDark,
    backlit,
    centerMean: center.mean,
    centerStd: center.std,
    borderMean: border,
  };
}