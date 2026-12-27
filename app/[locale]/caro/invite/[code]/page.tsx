import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { CaroGuestScreen } from "@/components/mascot/game/be-da-caro-guest";
import { pageLocaleMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, code } = await params;
  const t = await getTranslations({ locale, namespace: "mascot" });
  return pageLocaleMetadata({
    title: t("game.caro.invite.metaTitle"),
    description: t("game.caro.invite.metaDescription"),
    locale,
    path: `/caro/invite/${encodeURIComponent(code)}`,
    noIndex: true,
    noFollow: true,
  });
}

export default async function CaroInvitePage({ params }: Props) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  return <CaroGuestScreen key={code} code={code} locale={locale} />;
}
