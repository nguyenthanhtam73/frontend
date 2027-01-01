/** Build a minimal JPEG (SOI + APP1 Exif + EOI) for unit tests. */
export function minimalJpegWithExifOrientation(orientation: number): Uint8Array {
  const tiff = new Uint8Array([
    0x45,
    0x78,
    0x69,
    0x66,
    0x00,
    0x00,
    0x49,
    0x49,
    0x2a,
    0x00,
    0x08,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    0x12,
    0x01,
    0x03,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00,
    orientation & 0xff,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
  ]);
  const segmentLength = tiff.length + 2;
  const out = new Uint8Array(2 + 4 + tiff.length + 2);
  let o = 0;
  out[o++] = 0xff;
  out[o++] = 0xd8;
  out[o++] = 0xff;
  out[o++] = 0xe1;
  out[o++] = (segmentLength >> 8) & 0xff;
  out[o++] = segmentLength & 0xff;
  out.set(tiff, o);
  o += tiff.length;
  out[o++] = 0xff;
  out[o++] = 0xd9;
  return out;
}

/** Minimal SOI+EOI JPEG with no Exif segment (orientation reads as upright). */
export function minimalJpegWithoutExif(): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
}

export function fileFromJpegWithoutExif(name: string, padBytes = 0): File {
  const jpeg = minimalJpegWithoutExif();
  const body =
    padBytes > 0
      ? new Uint8Array([...jpeg, ...new Uint8Array(padBytes)])
      : jpeg;
  return new File([Uint8Array.from(body)], name, { type: "image/jpeg" });
}

export function fileFromJpegFixture(
  name: string,
  orientation: number,
  padBytes = 0,
): File {
  const jpeg = minimalJpegWithExifOrientation(orientation);
  const body =
    padBytes > 0
      ? new Uint8Array([...jpeg, ...new Uint8Array(padBytes)])
      : jpeg;
  return new File([Uint8Array.from(body)], name, { type: "image/jpeg" });
}