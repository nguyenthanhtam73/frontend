import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CompatibilityToolBanner } from "@/components/tools/compatibility-tool-banner";
import { pageSocialMetadata } from "@/lib/seo";
import { TOOLS_INDEX_PATH, compatibilityToolCopy } from "@/lib/tools/compatibility/copy";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const copy = compatibilityToolCopy(locale);
  return pageSocialMetadata({
    title: copy.toolsMetaTitle,
    description: copy.toolsMetaDescription,
    locale,
    path: TOOLS_INDEX_PATH,
  });
}

export default async function ToolsIndexPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const copy = compatibilityToolCopy(locale);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="space-y-3 text-center">
        <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{copy.toolsHeading}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{copy.toolsIntro}</p>
      </header>
      <CompatibilityToolBanner locale={locale} className="mt-8" />
    </div>
  );
}
