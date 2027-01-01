/**
 * Embedded probe JPEG: 4×3 stored pixels, EXIF orientation 6 (90° CW).
 * Browsers that auto-orient `<img>` / `drawImage` report natural 3×4.
 */
export const IMG_EXIF_PROBE_STORED_WIDTH = 4;
export const IMG_EXIF_PROBE_STORED_HEIGHT = 3;
export const IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH = 3;
export const IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT = 4;

export const IMG_EXIF_PROBE_JPEG_BASE64 =
  "/9j/4QAiRXhpZgAASUkqAAgAAAABABIBAwABAAAABgAAAAAAAAD/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABMAAEBAAAAAAAAAAAAAAAAAAAABgEBAQAAAAAAAAAAAAAAAAAABgcQAQAAAAAAAAAAAAAAAAAAAAARAQAAAAAAAAAAAAAAAAAAAAD/wAARCAACAAQDASIAAhEAAxEA/9oADAMBAAIRAxEAPwCLAFF/f//Z";

export type ImgExifAutoOrientProbeResult = {
  naturalWidth: number;
  naturalHeight: number;
};

export type ImgExifAutoOrientProbe = () => Promise<ImgExifAutoOrientProbeResult | null>;

let memoized: boolean | null = null;

/** Reset session cache (unit tests). */
export function resetImgExifAutoOrientProbeCache(): void {
  memoized = null;
}

export function imgReportsAutoOrientedDimensions(result: ImgExifAutoOrientProbeResult): boolean {
  return (
    result.naturalWidth === IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH &&
    result.naturalHeight === IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT
  );
}

function defaultProbe(): Promise<ImgExifAutoOrientProbeResult | null> {
  if (typeof Image === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({ naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight });
    };
    img.onerror = () => resolve(null);
    img.src = `data:image/jpeg;base64,${IMG_EXIF_PROBE_JPEG_BASE64}`;
  });
}

/**
 * When true, `<img>` / `drawImage` already applied EXIF (manual canvas transform would double-rotate).
 * When false, apply `exifOrientCanvasDrawSpec` on the stored pixel dimensions.
 */
export async function imgElementAutoAppliesExif(probe: ImgExifAutoOrientProbe = defaultProbe): Promise<boolean> {
  if (memoized != null) return memoized;
  const result = await probe();
  memoized = result != null && imgReportsAutoOrientedDimensions(result);
  return memoized;
}