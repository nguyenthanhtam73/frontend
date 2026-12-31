import type { PhotoAnalysisSample } from "./photo-analysis-sample";
import { sampleToAnalysisCanvas } from "./photo-analysis-sample";

export const FACE_DETECT_TIMEOUT_MS = 1_500;

export const FACE_MIN_AREA_FRACTION = 0.06;

export type FaceDetectOutcome =
  | { ok: true; present: boolean; tooSmall: boolean; areaFraction: number }
  | { ok: false };

export type FaceDetectorRuntime = {
  detect(sample: PhotoAnalysisSample): Promise<FaceDetectOutcome>;
};

let runtimePromise: Promise<FaceDetectorRuntime | null> | null = null;

async function loadRuntime(): Promise<FaceDetectorRuntime | null> {
  if (typeof window === "undefined") return null;
  try {
    const vision = await import("@mediapipe/tasks-vision");
    const wasmPath = "/mediapipe/wasm";
    const fileset = await vision.FilesetResolver.forVisionTasks(wasmPath);
    const detector = await vision.FaceDetector.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: "/mediapipe/models/blaze_face_short_range.tflite",
        delegate: "GPU",
      },
      runningMode: "IMAGE",
      minDetectionConfidence: 0.45,
    });
    return {
      async detect(sample) {
        const started =
          typeof performance !== "undefined" ? performance.now() : 0;
        try {
          const canvas = sampleToAnalysisCanvas(sample);
          if (!canvas) return { ok: false };
          const result = detector.detect(canvas);
        const detections = result?.detections ?? [];
        if (!detections.length) {
          return { ok: true, present: false, tooSmall: false, areaFraction: 0 };
        }
        const best = detections.reduce((a, b) => {
          const areaA = (a.boundingBox?.width ?? 0) * (a.boundingBox?.height ?? 0);
          const areaB = (b.boundingBox?.width ?? 0) * (b.boundingBox?.height ?? 0);
          return areaB > areaA ? b : a;
        });
        const box = best.boundingBox;
        if (!box || box.width <= 0 || box.height <= 0) {
          return { ok: true, present: false, tooSmall: false, areaFraction: 0 };
        }
        const area = box.width * box.height;
        const frame = sample.width * sample.height;
        const areaFraction = frame > 0 ? area / frame : 0;
        const outcome = {
          ok: true as const,
          present: true,
          tooSmall: areaFraction < FACE_MIN_AREA_FRACTION,
          areaFraction,
        };
        if (typeof performance !== "undefined" && typeof window !== "undefined") {
          try {
            (window as { __dadiaryLastFaceCheckMs?: number }).__dadiaryLastFaceCheckMs =
              performance.now() - started;
          } catch {
            /* ignore */
          }
        }
        return outcome;
        } catch {
          return { ok: false };
        }
      },
    };
  } catch {
    return null;
  }
}

function getRuntime(): Promise<FaceDetectorRuntime | null> {
  if (!runtimePromise) runtimePromise = loadRuntime();
  return runtimePromise;
}

/** Lazy MediaPipe face pass on the analysis sample. Never logs; never throws. */
function recordFaceCheckMs(ms: number): void {
  if (typeof window === "undefined") return;
  try {
    (window as { __dadiaryLastFaceCheckMs?: number }).__dadiaryLastFaceCheckMs = ms;
  } catch {
    /* ignore */
  }
}

export async function detectFaceOnSample(
  sample: PhotoAnalysisSample,
  timeoutMs = FACE_DETECT_TIMEOUT_MS,
): Promise<FaceDetectOutcome> {
  const started = typeof performance !== "undefined" ? performance.now() : 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const outcome = await Promise.race([
      (async () => {
        const runtime = await getRuntime();
        if (!runtime) return { ok: false } as FaceDetectOutcome;
        return runtime.detect(sample);
      })(),
      new Promise<FaceDetectOutcome>((resolve) => {
        timer = setTimeout(() => resolve({ ok: false }), timeoutMs);
      }),
    ]);
    if (started > 0 && typeof performance !== "undefined" && outcome.ok) {
      recordFaceCheckMs(performance.now() - started);
    }
    return outcome;
  } catch {
    return { ok: false };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Test hook: replace the lazy runtime (no MediaPipe in unit tests). */
export function __setFaceDetectorRuntimeForTest(
  runtime: FaceDetectorRuntime | null | undefined,
): void {
  runtimePromise = runtime === undefined ? null : Promise.resolve(runtime);
}