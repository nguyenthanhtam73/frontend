import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { MergedMessagesLayout } from "@/components/i18n/merged-messages-layout";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "handoff" });
  return {
    title: t("metaTitle"),
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function HandoffLayout({ children, params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <MergedMessagesLayout namespaces={["handoff"]}>{children}</MergedMessagesLayout>
  );
}
