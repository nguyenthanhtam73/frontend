import {
  compressOnboardingPhoto,
  isLikelyImageFile,
} from "@/lib/onboarding/compress-photo";
import { decodeOnboardingImageFile } from "@/lib/onboarding/decode-onboarding-image";

export type OnboardingPhotoItem = { file: File; preview: string };

export type ReplaceOnboardingPhotoAtResult =
  | { status: "replaced"; item: OnboardingPhotoItem }
  | { status: "ignored_non_image" }
  | { status: "failed" };

export type ReplaceOnboardingPhotoAtDeps = {
  compressPhoto: (file: File) => Promise<OnboardingPhotoItem>;
  decodeImageFile: (file: File) => Promise<void>;
};

const defaultDeps: ReplaceOnboardingPhotoAtDeps = {
  compressPhoto: compressOnboardingPhoto,
  decodeImageFile: decodeOnboardingImageFile,
};

export async function tryReplaceOnboardingPhotoAt(
  index: number,
  file: File,
  replacePhotoAt: (index: number, item: OnboardingPhotoItem) => void,
  deps: Partial<ReplaceOnboardingPhotoAtDeps> = {},
): Promise<ReplaceOnboardingPhotoAtResult> {
  const { compressPhoto, decodeImageFile } = { ...defaultDeps, ...deps };
  if (!isLikelyImageFile(file)) {
    return { status: "ignored_non_image" };
  }
  try {
    await decodeImageFile(file);
    const item = await compressPhoto(file);
    replacePhotoAt(index, item);
    return { status: "replaced", item };
  } catch {
    return { status: "failed" };
  }
}