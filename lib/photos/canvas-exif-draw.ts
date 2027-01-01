import type { JpegExifOrientation } from "@/lib/photos/jpeg-exif-orientation";

/** Canvas 2D transform matrix (same order as `CanvasRenderingContext2D.transform`). */
export type ExifCanvasMatrix = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
];

export type ExifOrientDrawSpec = {
  matrix: ExifCanvasMatrix;
  /** Width of the stored pixel rectangle passed to `drawImage`. */
  drawWidth: number;
  /** Height of the stored pixel rectangle passed to `drawImage`. */
  drawHeight: number;
};

/** Display size after applying EXIF orientation to stored pixel dimensions. */
export function orientedPixelDimensions(
  storedWidth: number,
  storedHeight: number,
  orientation: JpegExifOrientation,
): { width: number; height: number } {
  if (orientation >= 5 && orientation <= 8) {
    return { width: storedHeight, height: storedWidth };
  }
  return { width: storedWidth, height: storedHeight };
}

/**
 * EXIF orientation → canvas transform + draw box.
 * `canvasWidth` / `canvasHeight` are the upright (oriented) output size (W, H).
 */
export function exifOrientCanvasDrawSpec(
  orientation: JpegExifOrientation,
  canvasWidth: number,
  canvasHeight: number,
): ExifOrientDrawSpec {
  const W = canvasWidth;
  const H = canvasHeight;
  const swaps = orientation >= 5 && orientation <= 8;
  const drawWidth = swaps ? H : W;
  const drawHeight = swaps ? W : H;

  const matrixByOrientation: Record<JpegExifOrientation, ExifCanvasMatrix> = {
    1: [1, 0, 0, 1, 0, 0],
    2: [-1, 0, 0, 1, W, 0],
    3: [-1, 0, 0, -1, W, H],
    4: [1, 0, 0, -1, 0, H],
    5: [0, 1, 1, 0, 0, 0],
    6: [0, 1, -1, 0, W, 0],
    7: [0, -1, -1, 0, W, H],
    8: [0, -1, 1, 0, 0, H],
  };

  return {
    matrix: matrixByOrientation[orientation],
    drawWidth,
    drawHeight,
  };
}

/** Map a stored-image corner through the draw spec (before scaling to a smaller canvas). */
export function mapStoredPointThroughExifDraw(
  storedX: number,
  storedY: number,
  spec: ExifOrientDrawSpec,
): readonly [number, number] {
  const [a, b, c, d, e, f] = spec.matrix;
  return [a * storedX + c * storedY + e, b * storedX + d * storedY + f];
}

/**
 * Draw stored pixels upright using the standard EXIF matrices (see `exifOrientCanvasDrawSpec`).
 */
export function drawImageUprightFromExif(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  orientation: JpegExifOrientation,
  canvasWidth: number,
  canvasHeight: number,
): void {
  const spec = exifOrientCanvasDrawSpec(orientation, canvasWidth, canvasHeight);
  ctx.save();
  const [a, b, c, d, e, f] = spec.matrix;
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0, spec.drawWidth, spec.drawHeight);
  ctx.restore();
}