/** Build RGBA samples for brightness / quality unit tests (no decode). */
export function graySampleToRgba(
  gray: ArrayLike<number>,
  width: number,
  height: number,
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const g = Math.round(Math.max(0, Math.min(255, gray[i] ?? 0)));
    const o = i * 4;
    rgba[o] = g;
    rgba[o + 1] = g;
    rgba[o + 2] = g;
    rgba[o + 3] = 255;
  }
  return rgba;
}

export function fillGray(width: number, height: number, value: number): Float64Array {
  const g = new Float64Array(width * height);
  g.fill(value);
  return g;
}

export function fillCenterGray(
  width: number,
  height: number,
  centerValue: number,
  borderValue: number,
  centerFraction = 0.8,
): Float64Array {
  const g = new Float64Array(width * height);
  const cropW = Math.round(width * centerFraction);
  const cropH = Math.round(height * centerFraction);
  const x0 = Math.floor((width - cropW) / 2);
  const y0 = Math.floor((height - cropH) / 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inCenter =
        x >= x0 && x < x0 + cropW && y >= y0 && y < y0 + cropH;
      g[y * width + x] = inCenter ? centerValue : borderValue;
    }
  }
  return g;
}