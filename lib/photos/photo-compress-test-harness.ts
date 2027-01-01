import { resetImgExifAutoOrientProbeCache } from "@/lib/photos/img-exif-auto-orient";

export type StoredImageDims = { width: number; height: number };

export type RecordedEncode = {
  canvasWidth: number;
  canvasHeight: number;
  quality: number;
};

export type PhotoCompressDomHarness = {
  encodeCalls: number;
  encodes: RecordedEncode[];
  install(resolveStoredDims: (file: File) => StoredImageDims): void;
  reset(): void;
  restore(): void;
};

export function createPhotoCompressDomHarness(): PhotoCompressDomHarness {
  const originalDocument = globalThis.document;
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  const originalImage = globalThis.Image;
  const originalUrl = globalThis.URL;

  const urlToBlob = new Map<string, Blob>();
  const blobToDims = new WeakMap<Blob, StoredImageDims>();

  let resolveStoredDims: ((file: File) => StoredImageDims) | null = null;
  let encodeCalls = 0;
  const encodes: RecordedEncode[] = [];

  function install(resolver: (file: File) => StoredImageDims) {
    resolveStoredDims = resolver;

    class FakeImage {
      naturalWidth = 1;
      naturalHeight = 1;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      style: { imageOrientation?: string } = {};
      private _src = "";

      get src() {
        return this._src;
      }

      set src(value: string) {
        this._src = value;
        const blob = urlToBlob.get(value);
        const dims =
          (blob instanceof File && blobToDims.get(blob)) ||
          (blob ? blobToDims.get(blob) : undefined) ||
          (blob instanceof File && resolveStoredDims?.(blob));
        if (dims) {
          this.naturalWidth = dims.width;
          this.naturalHeight = dims.height;
        }
        queueMicrotask(() => this.onload?.());
      }
    }

    const ctx = {
      fillStyle: "",
      fillRect() {},
      drawImage() {},
      save() {},
      restore() {},
      rotate() {},
      translate() {},
      scale() {},
      transform() {},
    };

    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ctx,
      toBlob(
        callback: (blob: Blob | null) => void,
        _type: string,
        quality: number,
      ) {
        encodeCalls += 1;
        encodes.push({ canvasWidth: canvas.width, canvasHeight: canvas.height, quality });
        callback(new Blob([new Uint8Array(128)], { type: "image/jpeg" }));
      },
    };

    globalThis.document = {
      createElement(tag: string) {
        if (tag === "canvas") return canvas as unknown as HTMLCanvasElement;
        throw new Error(`unexpected ${tag}`);
      },
    } as unknown as Document;

    globalThis.createImageBitmap = async () => {
      throw new Error("bitmap unsupported");
    };

    globalThis.Image = FakeImage as unknown as typeof Image;

    globalThis.URL = {
      createObjectURL(blob: Blob) {
        const url = `blob:compress-test-${urlToBlob.size}`;
        urlToBlob.set(url, blob);
        if (blob instanceof File && resolveStoredDims) {
          const dims = resolveStoredDims(blob);
          blobToDims.set(blob, dims);
        }
        return url;
      },
      revokeObjectURL(url: string) {
        urlToBlob.delete(url);
      },
    } as unknown as typeof URL;
  }

  function reset() {
    encodeCalls = 0;
    encodes.length = 0;
    resetImgExifAutoOrientProbeCache();
    urlToBlob.clear();
  }

  function restore() {
    reset();
    globalThis.document = originalDocument;
    globalThis.createImageBitmap = originalCreateImageBitmap;
    globalThis.Image = originalImage;
    globalThis.URL = originalUrl;
    resolveStoredDims = null;
  }

  return {
    get encodeCalls() {
      return encodeCalls;
    },
    get encodes() {
      return encodes;
    },
    install,
    reset,
    restore,
  };
}