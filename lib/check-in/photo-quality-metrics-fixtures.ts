/** Product-lead portrait metrics (no image files — decision numbers only). */
export type PhotoQualityMetricsRow = {
  image: string;
  skin: string;
  expected: "none" | "too_dark" | "backlit" | "blur";
  centerMean: number;
  centerStd: number;
  borderMean: number;
  centerP95: number;
  blurScore: number;
};

export const PHOTO_QUALITY_METRICS_TABLE: PhotoQualityMetricsRow[] = [
  { image: "dark-c01-backlit.jpg", skin: "dark", expected: "backlit", centerMean: 114.1, centerStd: 73.0, borderMean: 233.5, centerP95: 140, blurScore: 0.026 },
  { image: "dark-c01-base.jpg", skin: "dark", expected: "none", centerMean: 97.7, centerStd: 62.8, borderMean: 103.1, centerP95: 215, blurScore: 0.198 },
  { image: "dark-c01-blur7.jpg", skin: "dark", expected: "blur", centerMean: 97.7, centerStd: 59.8, borderMean: 103.2, centerP95: 203, blurScore: 0.006 },
  { image: "dark-c01-dark30.jpg", skin: "dark", expected: "too_dark", centerMean: 28.5, centerStd: 18.8, borderMean: 30.2, centerP95: 64, blurScore: 0.204 },
  { image: "dark-c01-under72.jpg", skin: "dark", expected: "none", centerMean: 69.7, centerStd: 45.2, borderMean: 73.6, centerP95: 154, blurScore: 0.199 },
  { image: "dark-c05-backlit.jpg", skin: "dark", expected: "backlit", centerMean: 97.3, centerStd: 77.3, borderMean: 228.3, centerP95: 111, blurScore: 0.038 },
  { image: "dark-c05-base.jpg", skin: "dark", expected: "none", centerMean: 46.5, centerStd: 46.7, borderMean: 36.8, centerP95: 162, blurScore: 0.399 },
  { image: "dark-c05-blur7.jpg", skin: "dark", expected: "blur", centerMean: 46.5, centerStd: 44.6, borderMean: 36.9, centerP95: 159, blurScore: 0.005 },
  { image: "dark-c05-dark30.jpg", skin: "dark", expected: "too_dark", centerMean: 13.4, centerStd: 13.9, borderMean: 10.6, centerP95: 48, blurScore: 0.402 },
  { image: "dark-c05-under72.jpg", skin: "dark", expected: "none", centerMean: 32.9, centerStd: 33.6, borderMean: 26.0, centerP95: 116, blurScore: 0.400 },
  { image: "dark-c15-backlit.jpg", skin: "dark", expected: "backlit", centerMean: 117.0, centerStd: 69.1, borderMean: 231.5, centerP95: 138, blurScore: 0.010 },
  { image: "dark-c15-base.jpg", skin: "dark", expected: "none", centerMean: 104.4, centerStd: 42.8, borderMean: 103.5, centerP95: 165, blurScore: 0.115 },
  { image: "dark-c15-blur7.jpg", skin: "dark", expected: "blur", centerMean: 104.6, centerStd: 41.8, borderMean: 103.7, centerP95: 164, blurScore: 0.004 },
  { image: "dark-c15-dark30.jpg", skin: "dark", expected: "too_dark", centerMean: 30.7, centerStd: 12.9, borderMean: 30.5, centerP95: 49, blurScore: 0.209 },
  { image: "dark-c15-under72.jpg", skin: "dark", expected: "none", centerMean: 74.5, centerStd: 30.8, borderMean: 73.9, centerP95: 118, blurScore: 0.116 },
  { image: "dark-c18-backlit.jpg", skin: "dark", expected: "backlit", centerMean: 107.9, centerStd: 71.7, borderMean: 226.8, centerP95: 128, blurScore: 0.008 },
  { image: "dark-c18-base.jpg", skin: "dark", expected: "none", centerMean: 71.0, centerStd: 52.5, borderMean: 39.6, centerP95: 154, blurScore: 0.074 },
  { image: "dark-c18-blur7.jpg", skin: "dark", expected: "blur", centerMean: 71.0, centerStd: 51.3, borderMean: 39.6, centerP95: 152, blurScore: 0.003 },
  { image: "dark-c18-dark30.jpg", skin: "dark", expected: "too_dark", centerMean: 20.7, centerStd: 15.7, borderMean: 11.4, centerP95: 46, blurScore: 0.136 },
  { image: "dark-c18-under72.jpg", skin: "dark", expected: "none", centerMean: 50.5, centerStd: 37.8, borderMean: 27.9, centerP95: 110, blurScore: 0.075 },
  { image: "light-c10-backlit.jpg", skin: "light", expected: "backlit", centerMean: 126.6, centerStd: 58.8, borderMean: 230.2, centerP95: 124, blurScore: 0.046 },
  { image: "light-c10-base.jpg", skin: "light", expected: "none", centerMean: 114.5, centerStd: 91.8, borderMean: 167.3, centerP95: 206, blurScore: 0.111 },
  { image: "light-c10-blur7.jpg", skin: "light", expected: "blur", centerMean: 114.7, centerStd: 89.5, borderMean: 167.3, centerP95: 205, blurScore: 0.003 },
  { image: "light-c10-dark30.jpg", skin: "light", expected: "too_dark", centerMean: 33.7, centerStd: 27.5, borderMean: 49.7, centerP95: 61, blurScore: 0.114 },
  { image: "light-c10-under72.jpg", skin: "light", expected: "none", centerMean: 81.8, centerStd: 66.1, borderMean: 119.9, centerP95: 148, blurScore: 0.112 },
  { image: "light-c17-backlit.jpg", skin: "light", expected: "backlit", centerMean: 131.7, centerStd: 62.7, borderMean: 231.3, centerP95: 150, blurScore: 0.069 },
  { image: "light-c17-base.jpg", skin: "light", expected: "none", centerMean: 139.8, centerStd: 60.0, borderMean: 120.9, centerP95: 212, blurScore: 0.540 },
  { image: "light-c17-blur7.jpg", skin: "light", expected: "blur", centerMean: 139.8, centerStd: 56.8, borderMean: 120.8, centerP95: 211, blurScore: 0.005 },
  { image: "light-c17-dark30.jpg", skin: "light", expected: "too_dark", centerMean: 41.2, centerStd: 18.0, borderMean: 35.5, centerP95: 63, blurScore: 0.545 },
  { image: "light-c17-under72.jpg", skin: "light", expected: "none", centerMean: 100.1, centerStd: 43.2, borderMean: 86.5, centerP95: 152, blurScore: 0.543 },
  { image: "light-c21-backlit.jpg", skin: "light", expected: "backlit", centerMean: 129.8, centerStd: 68.2, borderMean: 230.6, centerP95: 160, blurScore: 0.026 },
  { image: "light-c21-base.jpg", skin: "light", expected: "none", centerMean: 141.3, centerStd: 61.9, borderMean: 125.9, centerP95: 218, blurScore: 0.175 },
  { image: "light-c21-blur7.jpg", skin: "light", expected: "blur", centerMean: 141.3, centerStd: 60.0, borderMean: 126.0, centerP95: 217, blurScore: 0.003 },
  { image: "light-c21-dark30.jpg", skin: "light", expected: "too_dark", centerMean: 41.6, centerStd: 18.7, borderMean: 37.0, centerP95: 65, blurScore: 0.180 },
  { image: "light-c21-under72.jpg", skin: "light", expected: "none", centerMean: 101.1, centerStd: 44.6, borderMean: 90.1, centerP95: 156, blurScore: 0.175 },
  { image: "light-c22-backlit.jpg", skin: "light", expected: "backlit", centerMean: 118.2, centerStd: 68.1, borderMean: 231.0, centerP95: 137, blurScore: 0.036 },
  { image: "light-c22-base.jpg", skin: "light", expected: "none", centerMean: 95.7, centerStd: 66.4, borderMean: 84.7, centerP95: 213, blurScore: 0.260 },
  { image: "light-c22-blur7.jpg", skin: "light", expected: "blur", centerMean: 95.7, centerStd: 64.5, borderMean: 84.6, centerP95: 211, blurScore: 0.003 },
  { image: "light-c22-dark30.jpg", skin: "light", expected: "too_dark", centerMean: 28.0, centerStd: 19.9, borderMean: 24.7, centerP95: 63, blurScore: 0.265 },
  { image: "light-c22-under72.jpg", skin: "light", expected: "none", centerMean: 68.3, centerStd: 47.8, borderMean: 60.4, centerP95: 153, blurScore: 0.261 },
  { image: "medium-c12-backlit.jpg", skin: "medium", expected: "backlit", centerMean: 125.6, centerStd: 62.5, borderMean: 232.1, centerP95: 135, blurScore: 0.007 },
  { image: "medium-c12-base.jpg", skin: "medium", expected: "none", centerMean: 122.6, centerStd: 40.4, borderMean: 114.9, centerP95: 173, blurScore: 0.120 },
  { image: "medium-c12-blur7.jpg", skin: "medium", expected: "blur", centerMean: 122.7, centerStd: 39.0, borderMean: 114.9, centerP95: 172, blurScore: 0.005 },
  { image: "medium-c12-dark30.jpg", skin: "medium", expected: "too_dark", centerMean: 36.0, centerStd: 12.1, borderMean: 33.7, centerP95: 51, blurScore: 0.132 },
  { image: "medium-c12-under72.jpg", skin: "medium", expected: "none", centerMean: 87.7, centerStd: 29.1, borderMean: 82.1, centerP95: 124, blurScore: 0.121 },
  { image: "medium-c14-backlit.jpg", skin: "medium", expected: "backlit", centerMean: 138.7, centerStd: 66.3, borderMean: 234.0, centerP95: 168, blurScore: 0.036 },
  { image: "medium-c14-base.jpg", skin: "medium", expected: "none", centerMean: 170.3, centerStd: 74.0, borderMean: 184.4, centerP95: 255, blurScore: 0.133 },
  { image: "medium-c14-blur7.jpg", skin: "medium", expected: "blur", centerMean: 170.4, centerStd: 71.8, borderMean: 184.4, centerP95: 255, blurScore: 0.003 },
  { image: "medium-c14-dark30.jpg", skin: "medium", expected: "too_dark", centerMean: 50.6, centerStd: 22.4, borderMean: 54.8, centerP95: 76, blurScore: 0.213 },
  { image: "medium-c14-under72.jpg", skin: "medium", expected: "none", centerMean: 122.0, centerStd: 53.3, borderMean: 132.1, centerP95: 183, blurScore: 0.134 },
  { image: "medium-c16-backlit.jpg", skin: "medium", expected: "backlit", centerMean: 120.8, centerStd: 68.4, borderMean: 232.2, centerP95: 141, blurScore: 0.043 },
  { image: "medium-c16-base.jpg", skin: "medium", expected: "none", centerMean: 110.4, centerStd: 57.5, borderMean: 90.7, centerP95: 185, blurScore: 0.407 },
  { image: "medium-c16-blur7.jpg", skin: "medium", expected: "blur", centerMean: 110.4, centerStd: 54.7, borderMean: 90.7, centerP95: 183, blurScore: 0.005 },
  { image: "medium-c16-dark30.jpg", skin: "medium", expected: "too_dark", centerMean: 32.4, centerStd: 17.2, borderMean: 26.5, centerP95: 55, blurScore: 0.415 },
  { image: "medium-c16-under72.jpg", skin: "medium", expected: "none", centerMean: 78.9, centerStd: 41.4, borderMean: 64.7, centerP95: 133, blurScore: 0.408 },
  { image: "medium-c19-backlit.jpg", skin: "medium", expected: "backlit", centerMean: 120.9, centerStd: 68.4, borderMean: 230.4, centerP95: 146, blurScore: 0.008 },
  { image: "medium-c19-base.jpg", skin: "medium", expected: "none", centerMean: 116.8, centerStd: 44.4, borderMean: 112.9, centerP95: 170, blurScore: 0.044 },
  { image: "medium-c19-blur7.jpg", skin: "medium", expected: "blur", centerMean: 117.0, centerStd: 43.8, borderMean: 113.2, centerP95: 171, blurScore: 0.003 },
  { image: "medium-c19-dark30.jpg", skin: "medium", expected: "too_dark", centerMean: 34.7, centerStd: 13.4, borderMean: 33.5, centerP95: 51, blurScore: 0.086 },
  { image: "medium-c19-under72.jpg", skin: "medium", expected: "none", centerMean: 83.5, centerStd: 32.0, borderMean: 80.7, centerP95: 122, blurScore: 0.045 },
];

/** Rows where blur threshold 0.05 false-flags; classifier returns blur, not none. */
export const PHOTO_QUALITY_METRICS_BLUR_FALSE_POSITIVES = new Set([
  "medium-c19-base.jpg",
  "medium-c19-under72.jpg",
]);