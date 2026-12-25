import { getTranslations } from "next-intl/server";

import { pageLocaleMetadata } from "@/lib/seo";

import dynamic from "next/dynamic";

import { ActivationPushCta } from "@/components/activation/activation-push-cta";
import { ActivationStreakCard } from "@/components/activation/activation-streak-card";
import { CheckInFirstVisit } from "@/components/activation/check-in-first-visit";
import { CheckInFormSkeleton } from "@/components/check-in/check-in-form-skeleton";
import { CheckInPageHero } from "@/components/check-in/check-in-page-hero";
import { BeDaIntroNudge } from "@/components/mascot/intro/be-da-intro-nudge";
import { BeDaHomeSlot } from "@/components/mascot/be-da-slots";
import { CheckInPageView } from "@/components/check-in/check-in-page-view";
import { OfflineNotice } from "@/components/site/offline-notice";

const CheckInForm = dynamic(
  () =>
    import("@/components/check-in/check-in-form").then((m) => ({
      default: m.CheckInForm,
    })),
  { loading: () => <CheckInFormSkeleton /> },
);

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.checkIn" });
  return pageLocaleMetadata({
    title: t("title"),
    description: t("description"),
    locale,
    path: "/check-in",
    noIndex: true,
  });
}

export default async function CheckInPage({ params }: Props) {
  await params;

  return (
    <div data-diary-page className="relative mx-auto w-full max-w-6xl px-4 pt-3 pb-28 sm:px-6 sm:py-10 sm:pb-10 lg:pb-14">
      <BeDaIntroNudge />
      <CheckInPageView />
      <CheckInPageHero part="title" />

      <CheckInForm>
        {/* Context stays on the page, under the photo / skip actions, so
            banners and step tiles cannot push those two controls below the fold. */}
        <div className="space-y-4 sm:space-y-6">
          {/* On phones Bé Da takes this row instead of floating, so she cannot cover text or buttons. */}
          <div className="be-da-diary-dock">
            <BeDaHomeSlot />
          </div>
          <CheckInPageHero part="details" />
          <ActivationStreakCard hideCheckInCta />
          <ActivationPushCta surface="check_in_page" onlyIfNeverCheckedIn />
          <CheckInFirstVisit />
          <OfflineNotice messageKey="offlineCheckInBody" />
        </div>
      </CheckInForm>
    </div>
  );
}
