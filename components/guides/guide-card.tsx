import { ArrowRight } from "lucide-react";

import { GuideIcon } from "@/components/guides/guide-icon";
import { Link } from "@/i18n/navigation";
import type { GuideArticle } from "@/lib/guides/catalog";
import { quickGuideCopy } from "@/lib/guides/quick";
import { guideReadingMinutes } from "@/lib/guides/word-count";

export function GuideCard({
  article,
  readLabel,
  compact = false,
}: {
  article: GuideArticle;
  readLabel: string;
  /** One-row link for every guide, not only the quick ones. */
  compact?: boolean;
}) {
  const icon = article.quick?.icon ?? article.visual?.icon;
  if (icon && (compact || article.quick)) {
    const minutes = quickGuideCopy(article.locale).minutes(guideReadingMinutes(article));
    return (
      <Link
        href={article.path}
        className="flex h-full items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 transition-colors hover:border-primary/35"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <GuideIcon icon={icon} className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">
            {article.quick ? minutes : `${article.kicker} · ${minutes}`}
          </span>
          <h3 className="text-sm font-semibold leading-snug tracking-tight">{article.title}</h3>
        </span>
        <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden />
      </Link>
    );
  }

  return (
    <Link
      href={article.path}
      className="flex h-full flex-col rounded-2xl border border-border/70 bg-card p-5 transition-colors hover:border-primary/35"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
        {article.kicker}
      </p>
      <h3 className="mt-2 text-lg font-semibold leading-snug tracking-tight">{article.title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
        {article.description}
      </p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
        {readLabel}
        <ArrowRight className="size-4" aria-hidden />
      </span>
    </Link>
  );
}
