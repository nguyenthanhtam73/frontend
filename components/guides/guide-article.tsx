import { getLocale } from "next-intl/server";

import { QuickGuideArticle } from "@/components/guides/quick-guide-article";
import { VisualGuideArticle } from "@/components/guides/visual-guide-article";
import { getGuideArticle, guideChrome, type GuideSlug } from "@/lib/guides/catalog";

export async function GuideArticleView({ slug }: { slug: GuideSlug }) {
  const locale = await getLocale();
  const article = getGuideArticle(slug, locale);
  const props = {
    article,
    locale,
    chrome: guideChrome(locale),
    related: article.related.map((relatedSlug) => getGuideArticle(relatedSlug, locale)),
  };
  return article.quick ? (
    <QuickGuideArticle {...props} quick={article.quick} />
  ) : (
    <VisualGuideArticle {...props} visual={article.visual} />
  );
}
