import { ArrowRight, FlaskConical } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { COMPATIBILITY_TOOL_PATH, compatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import { cn } from "@/lib/utils";

export function CompatibilityToolBanner({ locale, className }: { locale: string; className?: string }) {
  const copy = compatibilityToolCopy(locale);
  return (
    <aside
      data-testid="compatibility-tool-banner"
      className={cn(
        "flex gap-3 rounded-2xl border border-primary/25 bg-primary/[0.06] px-4 py-4 text-left sm:px-6",
        className,
      )}
    >
      <FlaskConical className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold sm:text-base">{copy.bannerTitle}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{copy.bannerBody}</p>
        <Link
          href={COMPATIBILITY_TOOL_PATH}
          className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {copy.bannerLink}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </aside>
  );
}
