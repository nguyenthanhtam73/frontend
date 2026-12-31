import {
  compressOnboardingPhoto,
  isLikelyImageFile,
} from "@/lib/onboarding/compress-photo";

export type OnboardingPhotoItem = { file: File; preview: string };

export type ReplaceOnboardingPhotoAtResult =
  | { status: "replaced"; item: OnboardingPhotoItem }
  | { status: "ignored_non_image" }
  | { status: "failed" };

export async function tryReplaceOnboardingPhotoAt(
  index: number,
  file: File,
  replacePhotoAt: (index: number, item: OnboardingPhotoItem) => void,
  compressPhoto: (file: File) => Promise<OnboardingPhotoItem> = compressOnboardingPhoto,
): Promise<ReplaceOnboardingPhotoAtResult> {
  if (!isLikelyImageFile(file)) {
    return { status: "ignored_non_image" };
  }
  try {
    const item = await compressPhoto(file);
    replacePhotoAt(index, item);
    return { status: "replaced", item };
  } catch {
    return { status: "failed" };
  }
}