import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BeDaIntroView } from "@/components/about/be-da-intro-view";
import { pageSocialMetadata } from "@/lib/seo";
import { BE_DA_INTRO_PATH } from "@/lib/site-nav";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.beDaIntroPage" });
  return pageSocialMetadata({
    title: t("title"),
    description: t("description"),
    locale,
    path: BE_DA_INTRO_PATH,
  });
}

export default async function BeDaIntroPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("aboutBeDa");
  return <BeDaIntroView t={(key) => t(key)} locale={locale} />;
}
