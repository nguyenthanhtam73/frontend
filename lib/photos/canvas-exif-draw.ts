import type { JpegExifOrientation } from "@/lib/photos/jpeg-exif-orientation";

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
 * Draw a decoded image (no orientation applied) into an upright canvas.
 * Used when createImageBitmap is unavailable and the <img> has image-orientation:none.
 */
export function drawImageUprightFromExif(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  storedWidth: number,
  storedHeight: number,
  orientation: JpegExifOrientation,
  canvasWidth: number,
  canvasHeight: number,
): void {
  ctx.save();
  switch (orientation) {
    case 1:
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      break;
    case 2:
      ctx.translate(canvasWidth, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      break;
    case 3:
      ctx.translate(canvasWidth, canvasHeight);
      ctx.rotate(Math.PI);
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      break;
    case 4:
      ctx.translate(0, canvasHeight);
      ctx.scale(1, -1);
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      break;
    case 5:
      ctx.rotate(0.5 * Math.PI);
      ctx.scale(1, -1);
      ctx.drawImage(img, 0, 0, canvasHeight, canvasWidth);
      break;
    case 6:
      ctx.rotate(0.5 * Math.PI);
      ctx.translate(0, -canvasHeight);
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      break;
    case 7:
      ctx.rotate(0.5 * Math.PI);
      ctx.translate(canvasWidth, -canvasHeight);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      break;
    case 8:
      ctx.rotate(-0.5 * Math.PI);
      ctx.translate(-canvasWidth, 0);
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      break;
    default:
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
  }
  ctx.restore();
  void storedWidth;
  void storedHeight;
}