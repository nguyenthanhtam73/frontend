import { CheckCircle2, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { AccountCta } from "@/components/about/account-cta";
import { AndroidHomeScreenSteps } from "@/components/faq/android-home-screen-steps";
import { AppMenuGuide } from "@/components/handoff/app-menu-guide";
import { IosInstallSteps } from "@/components/pwa/ios-install-banner";
import { Link } from "@/i18n/navigation";
import { landingStartHref } from "@/lib/landing/start-href";
import { ABOUT_PATH } from "@/lib/site-nav";

type Translate = (key: string) => string;
type PrivacyTranslate = (key: string) => string;

export function HoiDapView({
  t,
  tPrivacy,
}: {
  t: Translate;
  tPrivacy: PrivacyTranslate;
  locale: string;
}) {
  const photoLines = tPrivacy("photos.body").split(/(?<=\.)\s+/);
  const cta = (
    <AccountCta
      signupHref={landingStartHref()}
      memberHref="/check-in"
      signupLabel={t("cta")}
      memberLabel={t("ctaMember")}
    />
  );

  return (
    <div className="mx-auto max-w-2xl space-y-10 px-4 py-5 sm:py-10">
      <header className="space-y-2 text-center">
        <p className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          {t("pill")}
        </p>
        <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-4xl">{t("title")}</h1>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">{t("sub")}</p>
      </header>

      <section aria-labelledby="faq-scam" className="space-y-4">
        <h2 id="faq-scam" className="text-xl font-semibold tracking-tight text-balance">
          {t("faq.scam.question")}
        </h2>
        <p className="text-sm font-semibold leading-relaxed text-foreground">{t("faq.scam.body.lead")}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("faq.scam.body.who")}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("faq.scam.body.contactBefore")}
          <Link href={ABOUT_PATH} className="font-medium text-primary underline underline-offset-4">
            {t("links.about")}
          </Link>
          {t("faq.scam.body.contactAfter")}
        </p>
        <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-4">
          <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <ShieldCheck className="size-6 text-primary" aria-hidden />
            {tPrivacy("photos.title")}
          </h3>
          <ul className="space-y-2">
            {photoLines.map((line) => (
              <li key={line} className="flex gap-2 text-sm leading-relaxed">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <p className="text-pretty text-xs leading-relaxed text-muted-foreground">{tPrivacy("ai.body")}</p>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link href="/privacy" className="font-medium text-primary underline underline-offset-4">
              {t("links.privacy")}
            </Link>
            <Link href="/delete-account" className="font-medium text-primary underline underline-offset-4">
              {t("links.deleteAccount")}
            </Link>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("faq.scam.body.notSold")}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("faq.scam.body.free")}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("faq.scam.body.freeExtraBefore")}
          <Link href="/pricing" className="font-medium text-primary underline underline-offset-4">
            {t("links.pricing")}
          </Link>
          {t("faq.scam.body.freeExtraAfter")}
        </p>
      </section>

      <section aria-labelledby="faq-install" className="space-y-4">
        <h2 id="faq-install" className="text-xl font-semibold tracking-tight text-balance">
          {t("faq.install.question")}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("faq.install.body.intro")}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("faq.install.body.inApp")}</p>
        <IllustrationCard>
          <AppMenuGuide app="tiktok" os="android" />
        </IllustrationCard>
        <SubBlock title={t("android.heading")} intro={t("faq.install.body.androidIntro")}>
          <AndroidHomeScreenSteps />
        </SubBlock>
        <SubBlock title={t("ios.heading")} intro={t("faq.install.body.iosIntro")}>
          <IosInstallSteps />
        </SubBlock>
      </section>

      <section className="space-y-3 rounded-2xl border border-primary/30 bg-primary/[0.07] p-4 text-center">
        <h2 className="text-lg font-semibold tracking-tight">{t("ctaTitle")}</h2>
        {cta}
      </section>
    </div>
  );
}

function IllustrationCard({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-border/70 bg-card p-4">{children}</div>;
}

function SubBlock({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-base font-semibold tracking-tight">{title}</h3>
      <p className="text-sm text-muted-foreground">{intro}</p>
      {children}
    </div>
  );
}