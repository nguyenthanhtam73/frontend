import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { pairResult } from "@/lib/tools/compatibility/pair-content";
import type { PairPage } from "@/lib/tools/compatibility/pair-pages";
import { cn } from "@/lib/utils";

/** One tappable row per pair: its name and the table's verdict. */
export function PairPageLinks({
  pages,
  locale,
  className,
}: {
  pages: PairPage[];
  locale: string;
  className?: string;
}) {
  return (
    <ul data-testid="pair-page-links" className={cn("space-y-2", className)}>
      {pages.map((page) => (
        <li key={page.slug}>
          <Link
            href={page.path}
            className="flex min-h-12 items-center gap-3 rounded-2xl border border-border/70 bg-card px-4 py-2 transition-colors hover:border-primary/40 hover:bg-primary/[0.05]"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold">{page.name}</span>
              <span className="text-xs text-muted-foreground">{pairResult(page.slug, locale).label}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
