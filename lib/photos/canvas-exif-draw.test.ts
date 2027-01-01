import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { JpegExifOrientation } from "@/lib/photos/jpeg-exif-orientation";

import {
  exifOrientCanvasDrawSpec,
  mapStoredPointThroughExifDraw,
  orientedPixelDimensions,
} from "./canvas-exif-draw";

/** Stored sensor size used in every corner test. */
const STORED_W = 400;
const STORED_H = 300;

type Corner = "tl" | "tr" | "br" | "bl";

function storedCorner(corner: Corner): readonly [number, number] {
  switch (corner) {
    case "tl":
      return [0, 0];
    case "tr":
      return [STORED_W, 0];
    case "br":
      return [STORED_W, STORED_H];
    case "bl":
      return [0, STORED_H];
  }
}

/**
 * Hand-built from the EXIF orientation definitions (CIE 60366 / JPEG IFD0 Orientation).
 * Canvas origin is top-left; x right, y down.
 */
const EXIF_SPEC_CANVAS_CORNERS: Record<
  JpegExifOrientation,
  Record<Corner, readonly [number, number]>
> = {
  1: {
    tl: [0, 0],
    tr: [400, 0],
    br: [400, 300],
    bl: [0, 300],
  },
  2: {
    tl: [400, 0],
    tr: [0, 0],
    br: [0, 300],
    bl: [400, 300],
  },
  3: {
    tl: [400, 300],
    tr: [0, 300],
    br: [0, 0],
    bl: [400, 0],
  },
  4: {
    tl: [0, 300],
    tr: [400, 300],
    br: [400, 0],
    bl: [0, 0],
  },
  5: {
    tl: [0, 0],
    tr: [0, 400],
    br: [300, 400],
    bl: [300, 0],
  },
  6: {
    tl: [300, 0],
    tr: [300, 400],
    br: [0, 400],
    bl: [0, 0],
  },
  7: {
    tl: [300, 400],
    tr: [300, 0],
    br: [0, 0],
    bl: [0, 400],
  },
  8: {
    tl: [0, 400],
    tr: [0, 0],
    br: [300, 0],
    bl: [300, 400],
  },
};

describe("exifOrientCanvasDrawSpec corner mapping", () => {
  for (let orientation = 1 as JpegExifOrientation; orientation <= 8; orientation++) {
    const o = orientation as JpegExifOrientation;
    it(`maps stored corners to the EXIF upright canvas for orientation ${orientation}`, () => {
      const { width, height } = orientedPixelDimensions(STORED_W, STORED_H, o);
      const spec = exifOrientCanvasDrawSpec(o, width, height);
      const expected = EXIF_SPEC_CANVAS_CORNERS[o];
      for (const corner of ["tl", "tr", "br", "bl"] as const) {
        const [sx, sy] = storedCorner(corner);
        const mapped = mapStoredPointThroughExifDraw(sx, sy, spec);
        assert.deepEqual(
          mapped,
          expected[corner],
          `orientation ${orientation} corner ${corner}`,
        );
      }
    });
  }
});