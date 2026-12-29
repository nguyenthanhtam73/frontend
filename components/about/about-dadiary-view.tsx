import {
  BookOpen,
  Camera,
  CheckCircle2,
  FlaskConical,
  Heart,
  LineChart,
  ListChecks,
  Mail,
  Package,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";

import { AccountCta } from "@/components/about/account-cta";
import { StaticBeDa } from "@/components/about/static-be-da";
import { FacebookIcon, TikTokIcon } from "@/components/site/social-icons";
import { Link } from "@/i18n/navigation";
import { FACEBOOK_PROFILE_URL, TIKTOK_PROFILE_URL } from "@/lib/seo";
import { BE_DA_INTRO_PATH } from "@/lib/site-nav";
import { COMPATIBILITY_TOOL_PATH } from "@/lib/tools/compatibility/copy";

export const ABOUT_HELPS = [
  { key: "diary", icon: Camera, href: null },
  { key: "ai", icon: Sparkles, href: null },
  { key: "routine", icon: ListChecks, href: null },
  { key: "progress", icon: LineChart, href: null },
  { key: "cabinet", icon: Package, href: null },
  { key: "compatibility", icon: FlaskConical, href: COMPATIBILITY_TOOL_PATH },
  { key: "guides", icon: BookOpen, href: "/guides" },
  { key: "beda", icon: Heart, href: BE_DA_INTRO_PATH },
] as const;

const CHIP =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-border/80 bg-card px-4 text-sm font-medium transition-colors hover:border-primary/40";

type Translate = (key: string) => string;

export function AboutDaDiaryView({
  t,
  tPrivacy,
  locale,
  supportEmail,
}: {
  t: Translate;
  /** `legal.privacy`, so every data statement is the privacy page's own text. */
  tPrivacy: Translate;
  locale: string;
  supportEmail: string;
}) {
  const cta = (
    <AccountCta signupHref="/register" memberHref="/check-in" signupLabel={t("cta")} memberLabel={t("ctaMember")} />
  );
  const photoLines = tPrivacy("photos.body").split(/(?<=\.)\s+/);
  return (
    <div className="mx-auto max-w-2xl space-y-10 px-4 py-5 sm:py-10">
      <header className="space-y-4 text-center">
        <div className="space-y-2">
          <p className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {t("pill")}
          </p>
          <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-4xl">{t("title")}</h1>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">{t("sub")}</p>
        </div>
        <div className="flex justify-center rounded-3xl border border-border/70 bg-primary/[0.05] py-3 dark:bg-primary/10">
          <StaticBeDa locale={locale} look={{ glowLevel: 4 }} eager breathe className="w-40 sm:w-52" />
        </div>
        {cta}
      </header>

      <section aria-labelledby="helps" className="space-y-3">
        <h2 id="helps" className="text-center text-xl font-semibold tracking-tight">
          {t("helpsTitle")}
        </h2>
        <ul className="grid grid-cols-2 gap-3">
          {ABOUT_HELPS.map(({ key, icon: Icon, href }) => {
            const body = (
              <>
                <Icon className="size-6 text-primary" aria-hidden />
                <span className="text-sm font-semibold leading-snug">{t(`helps.${key}.title`)}</span>
                <span className="text-xs leading-relaxed text-muted-foreground">{t(`helps.${key}.body`)}</span>
              </>
            );
            const card = "flex h-full flex-col gap-1.5 rounded-2xl border bg-card p-3.5";
            return (
              <li key={key}>
                {href ? (
                  <Link href={href} className={`${card} border-primary/30 transition-colors hover:border-primary/60`}>
                    {body}
                  </Link>
                ) : (
                  <div className={`${card} border-border/70`}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section
        aria-labelledby="medical"
        className="flex gap-3 rounded-2xl border border-primary/30 bg-primary/[0.07] p-4"
      >
        <Stethoscope className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden />
        <div className="space-y-1">
          <h2 id="medical" className="text-base font-semibold tracking-tight">
            {tPrivacy("medical.title")}
          </h2>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{tPrivacy("medical.body")}</p>
        </div>
      </section>

      <section aria-labelledby="photos" className="space-y-3 rounded-2xl border border-border/70 bg-card p-4">
        <h2 id="photos" className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <ShieldCheck className="size-6 text-primary" aria-hidden />
          {tPrivacy("photos.title")}
        </h2>
        <ul className="space-y-2">
          {photoLines.map((line) => (
            <li key={line} className="flex gap-2 text-sm leading-relaxed">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t border-border/60 pt-3">
          <h3 className="text-sm font-semibold">{tPrivacy("ai.title")}</h3>
          <p className="text-pretty text-xs leading-relaxed text-muted-foreground">{tPrivacy("ai.body")}</p>
        </div>
        <Link href="/privacy" className="inline-flex min-h-9 items-center text-sm font-medium text-primary underline underline-offset-4">
          {t("privacyLink")}
        </Link>
      </section>

      <section aria-labelledby="contact" className="space-y-3 text-center">
        <div className="space-y-1">
          <h2 id="contact" className="text-xl font-semibold tracking-tight">
            {t("contactTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("contactBody")}</p>
        </div>
        <ul className="flex flex-wrap justify-center gap-2">
          <li>
            <a href={`mailto:${supportEmail}`} className={CHIP}>
              <Mail className="size-4 text-primary" aria-hidden />
              {supportEmail}
            </a>
          </li>
          <li>
            <a href={FACEBOOK_PROFILE_URL} target="_blank" rel="noopener noreferrer" className={CHIP}>
              <FacebookIcon className="size-4 text-primary" />
              Facebook
            </a>
          </li>
          <li>
            <a href={TIKTOK_PROFILE_URL} target="_blank" rel="noopener noreferrer" className={CHIP}>
              <TikTokIcon className="size-4 text-primary" />
              TikTok
            </a>
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-2xl border border-primary/30 bg-primary/[0.07] p-4 text-center">
        <h2 className="text-lg font-semibold tracking-tight">{t("joinTitle")}</h2>
        {cta}
      </section>
    </div>
  );
}
