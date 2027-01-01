import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { HoiDapView } from "@/components/faq/hoi-dap-view";
import { buildHoiDapFaqJsonLd, HOI_DAP_PATH } from "@/lib/marketing/hoi-dap-faq";
import { pageSocialMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.hoiDapPage" });
  return pageSocialMetadata({
    title: t("title"),
    description: t("description"),
    locale,
    path: HOI_DAP_PATH,
  });
}

export default async function HoiDapPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("hoiDap");
  const tPrivacy = await getTranslations("legal.privacy");
  const tIos = await getTranslations("iosInstall");
  const faqLd = buildHoiDapFaqJsonLd({
    t: (key) => t(key),
    tPrivacy: (key) => tPrivacy(key),
    tIos: (key) => tIos(key),
    tAndroid: (key) => t(`android.${key}`),
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <HoiDapView t={(key) => t(key)} tPrivacy={(key) => tPrivacy(key)} locale={locale} />
    </>
  );
}