import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT,
  IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH,
  imgElementAutoAppliesExif,
  imgReportsAutoOrientedDimensions,
  resetImgExifAutoOrientProbeCache,
} from "./img-exif-auto-orient";

describe("imgElementAutoAppliesExif", () => {
  afterEach(() => {
    resetImgExifAutoOrientProbeCache();
  });

  it("detects browsers that already upright the probe image", async () => {
    const applies = await imgElementAutoAppliesExif(async () => ({
      naturalWidth: IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH,
      naturalHeight: IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT,
    }));
    assert.equal(applies, true);
  });

  it("detects browsers that leave the probe at stored dimensions", async () => {
    const applies = await imgElementAutoAppliesExif(async () => ({
      naturalWidth: 4,
      naturalHeight: 3,
    }));
    assert.equal(applies, false);
  });

  it("memoizes the probe result for the session", async () => {
    let calls = 0;
    const probe = async () => {
      calls += 1;
      return { naturalWidth: IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH, naturalHeight: IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT };
    };
    assert.equal(await imgElementAutoAppliesExif(probe), true);
    assert.equal(await imgElementAutoAppliesExif(probe), true);
    assert.equal(calls, 1);
  });

  it("falls back to manual transforms when the probe cannot load", async () => {
    assert.equal(await imgElementAutoAppliesExif(async () => null), false);
    assert.equal(imgReportsAutoOrientedDimensions({ naturalWidth: 2, naturalHeight: 2 }), false);
  });
});