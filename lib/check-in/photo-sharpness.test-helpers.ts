/** Shared synthetic face gray frames for sharpness / brightness tests. */
export function mulberry(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s & 0xffff) / 0xffff;
  };
}

/** Face-like gray frame: hairline, eyes, lips, and skin texture. */
export function faceGray(w: number, h: number, amp = 16, seed = 7): Float64Array {
  const rand = mulberry(seed);
  const g = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const ny = y / h;
      let v = 188 + 18 * Math.sin(ny * Math.PI) - 12 * nx;
      if (ny < 0.18) v = 32;
      if (
        ny > 0.3 &&
        ny < 0.345 &&
        ((nx > 0.22 && nx < 0.42) || (nx > 0.58 && nx < 0.78))
      ) {
        v = 40;
      }
      const paintEye = (cx: number) => {
        const dx = (nx - cx) * w;
        const dy = (ny - 0.42) * h;
        const d2 = dx * dx + dy * dy;
        if (d2 < (w * 0.045) ** 2) v = 245;
        if (d2 < (w * 0.025) ** 2) v = 25;
      };
      paintEye(0.33);
      paintEye(0.67);
      if (nx > 0.46 && nx < 0.54 && ny > 0.46 && ny < 0.62) v -= 28;
      if (ny > 0.7 && ny < 0.76 && nx > 0.38 && nx < 0.62) v = 110;
      if (nx < 0.06 || nx > 0.94) v = 210;
      v += (rand() - 0.5) * amp;
      g[y * w + x] = Math.max(0, Math.min(255, v));
    }
  }
  return g;
}

/** Darker skin tone variant while keeping facial structure / texture. */
export function deepSkinFaceGray(w: number, h: number): Float64Array {
  const g = faceGray(w, h, 12, 19);
  for (let i = 0; i < g.length; i++) {
    g[i] = Math.max(0, Math.min(255, g[i]! * 0.52));
  }
  return g;
}