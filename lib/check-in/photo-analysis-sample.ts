import { scaledPhotoDimensions } from "@/lib/onboarding/compress-photo";

import {
  PHOTO_BLUR_ANALYSIS_MAX_EDGE,
  PHOTO_BLUR_MAX_SAMPLE_PIXELS,
  PHOTO_BLUR_MIN_EDGE,
} from "./photo-sharpness";

export const PHOTO_BLUR_RESIZE_MIN_BYTES = 80_000;

export type PhotoAnalysisSample = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

export function blurDecodeOptions(byteSize: number): ImageBitmapOptions {
  const options: ImageBitmapOptions = {
    imageOrientation: "from-image",
    resizeQuality: "low",
  };
  if (byteSize >= PHOTO_BLUR_RESIZE_MIN_BYTES) {
    options.resizeWidth = PHOTO_BLUR_ANALYSIS_MAX_EDGE;
  }
  return options;
}

function drawToSample(
  sourceWidth: number,
  sourceHeight: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
): PhotoAnalysisSample | null {
  if (typeof document === "undefined") return null;
  const { width, height } = scaledPhotoDimensions(
    sourceWidth,
    sourceHeight,
    PHOTO_BLUR_ANALYSIS_MAX_EDGE,
  );
  if (width < PHOTO_BLUR_MIN_EDGE || height < PHOTO_BLUR_MIN_EDGE) return null;
  if (width * height > PHOTO_BLUR_MAX_SAMPLE_PIXELS) return null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  draw(ctx, width, height);
  const image = ctx.getImageData(0, 0, width, height);
  if (image.data.length < width * height * 4) return null;
  return { data: image.data, width, height };
}

async function sampleFromBitmap(file: Blob): Promise<PhotoAnalysisSample | null> {
  if (typeof createImageBitmap !== "function") return null;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file, blurDecodeOptions(file.size));
    if (bitmap.width < 1 || bitmap.height < 1) return null;
    const source = bitmap;
    return drawToSample(source.width, source.height, (ctx, width, height) => {
      ctx.drawImage(source, 0, 0, width, height);
    });
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
}

async function sampleFromImageElement(file: Blob): Promise<PhotoAnalysisSample | null> {
  if (typeof document === "undefined") return null;
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return null;

  let url: string | null = null;
  try {
    url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = url!;
    });
    if (!img || img.naturalWidth < 1 || img.naturalHeight < 1) return null;
    return drawToSample(img.naturalWidth, img.naturalHeight, (ctx, width, height) => {
      ctx.drawImage(img, 0, 0, width, height);
    });
  } catch {
    return null;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}

/** Downscaled RGBA sample (~320px long edge). Returns null on failure. Never throws. */
export async function readPhotoAnalysisSample(file: Blob): Promise<PhotoAnalysisSample | null> {
  if (typeof document === "undefined") return null;
  if (!file || file.size <= 0) return null;
  const fromBitmap = await sampleFromBitmap(file);
  if (fromBitmap) return fromBitmap;
  return sampleFromImageElement(file);
}

/** Build a sample canvas for vision models (same pixels as analysis). */
export function sampleToAnalysisCanvas(sample: PhotoAnalysisSample): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = sample.width;
  canvas.height = sample.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const image = new ImageData(
    new Uint8ClampedArray(sample.data),
    sample.width,
    sample.height,
  );
  ctx.putImageData(image, 0, 0);
  return canvas;
}