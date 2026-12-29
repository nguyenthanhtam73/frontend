import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AboutDaDiaryView } from "@/components/about/about-dadiary-view";
import { SUPPORT_EMAIL } from "@/lib/config";
import { absoluteUrl, ORGANIZATION_SAME_AS, pageSocialMetadata, SITE_NAME, siteOrigin } from "@/lib/seo";
import { ABOUT_PATH } from "@/lib/site-nav";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.aboutPage" });
  return pageSocialMetadata({
    title: t("title"),
    description: t("description"),
    locale,
    path: ABOUT_PATH,
  });
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("aboutDaDiary");
  const tPrivacy = await getTranslations("legal.privacy");
  const tMeta = await getTranslations("metadata.aboutPage");

  const aboutLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: tMeta("title"),
    description: tMeta("description"),
    url: absoluteUrl(locale, ABOUT_PATH),
    inLanguage: locale,
    mainEntity: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteOrigin(),
      email: SUPPORT_EMAIL,
      sameAs: [...ORGANIZATION_SAME_AS],
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutLd) }} />
      <AboutDaDiaryView
        t={(key) => t(key)}
        tPrivacy={(key) => tPrivacy(key)}
        locale={locale}
        supportEmail={SUPPORT_EMAIL}
      />
    </>
  );
}
