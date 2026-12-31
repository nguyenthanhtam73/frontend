/** i18n key for uncertain readback body — questions vs no questions shown. */
export function readbackUncertainBodyKey(
  clarifyQuestions: readonly string[] | undefined,
): "readbackUncertain.body" | "readbackUncertain.bodyNoQuestions" {
  const qs = (clarifyQuestions ?? []).map((q) => q.trim()).filter(Boolean);
  return qs.length > 0 ? "readbackUncertain.body" : "readbackUncertain.bodyNoQuestions";
}