import type { GuideArticleCopy, GuideFigure } from "./types";

/** In-article diagrams. OG card is separate. */
export function listGuideFigures(article: GuideArticleCopy): GuideFigure[] {
  return article.visual?.sections.flatMap((section) => (section.figure ? [section.figure] : [])) ?? [];
}
