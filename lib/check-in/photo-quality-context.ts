/** Check-in slot 0 = front face; slot 1 = angle / zone close-up (face check skipped). */
export function shouldSkipFacePhotoQualityCheck(checkInSlot: 0 | 1): boolean {
  return checkInSlot === 1;
}