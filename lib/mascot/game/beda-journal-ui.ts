/** Secondary symptom chips start expanded when any are already selected. */
export function journalSymptomsDefaultExpanded(selectedSymptomIds: readonly string[]): boolean {
  return selectedSymptomIds.length > 0;
}