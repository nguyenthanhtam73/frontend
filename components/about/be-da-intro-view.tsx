/* eslint-disable @next/next/no-img-element -- stacked transparent art layers, served as-is like the game figure */
import { ArrowRight, CalendarClock, FlaskConical, SunMoon } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

import { AccountCta } from "@/components/about/account-cta";
import { StaticBeDa, type BeDaLook } from "@/components/about/static-be-da";
import { Link } from "@/i18n/navigation";
import { BE_DA_PATH, buildAuthHrefWithNext } from "@/lib/auth/return-path";
import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import { DEFAULT_MASCOT_IDS } from "@/lib/mascot/catalog";
import { treePlantSrc, treePotSrc } from "@/lib/mascot/game/room-tree";
import { HEADBAND_GLOW_LEVEL, STAR_CLIP_GLOW_LEVEL } from "@/lib/mascot/glow";
import { ABOUT_PATH } from "@/lib/site-nav";

export const CARE_LOOKS: { key: string; look: BeDaLook }[] = [
  { key: "glow", look: { mood: "sparkle", glowLevel: 4 } },
  { key: "away", look: { missedDays: 3 } },
  { key: "back", look: { mood: "hug_return" } },
];

/** The two level gifts, then two xu-shop looks. */
export const OUTFIT_LOOKS: { key: string; look: BeDaLook; closeUp?: boolean }[] = [
  { key: "headband", look: { glowLevel: HEADBAND_GLOW_LEVEL }, closeUp: true },
  { key: "starClip", look: { glowLevel: STAR_CLIP_GLOW_LEVEL, accessories: [DEFAULT_MASCOT_IDS.accessory] }, closeUp: true },
  { key: "glasses", look: { glasses: "acc_kinh_tim" }, closeUp: true },
  { key: "spa", look: { outfit: "spa_01", hat: "spa_02", held: "spa_04" } },
];

export const TREE_STAGES: { key: string; stage: number }[] = [
  { key: "sprout", stage: 2 },
  { key: "bud", stage: 4 },
  { key: "bloom", stage: 7 },
];

export const LOBBY_LOOKS: { look: BeDaLook; position: string }[] = [
  { look: { glasses: "acc_kinh_tim" }, position: "left-[8%] bottom-[14%]" },
  { look: {}, position: "left-[36%] bottom-[30%]" },
  { look: { gender: "male" }, position: "right-[8%] bottom-[10%]" },
];

const CABINET_CHIPS = [
  { key: "expiry", icon: CalendarClock },
  { key: "time", icon: SunMoon },
  { key: "check", icon: FlaskConical },
] as const;

const ROOM_ART = mascotAssetUrl("/mascot/rooms/spa-room-landscape.webp");
const TILE = "rounded-2xl border border-border/70 bg-primary/[0.05] dark:bg-primary/10";

function Section({ id, title, body, children }: { id: string; title: string; body: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="space-y-1.5 text-center">
        <h2 id={id} className="text-balance text-xl font-semibold tracking-tight">
          {title}
        </h2>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
      {children}
    </section>
  );
}

export function BeDaIntroView({ t, locale }: { t: (key: string) => string; locale: string }) {
  const cta = (
    <AccountCta
      signupHref={buildAuthHrefWithNext("/register", BE_DA_PATH)}
      memberHref={BE_DA_PATH}
      signupLabel={t("cta")}
      memberLabel={t("ctaMember")}
    />
  );
  return (
    <div className="mx-auto max-w-2xl space-y-12 px-4 py-5 sm:py-10">
      <header className="space-y-4 text-center">
        <div className="space-y-2">
          <p className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {t("pill")}
          </p>
          <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-4xl">{t("title")}</h1>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">{t("sub")}</p>
        </div>
        <div
          role="img"
          aria-label={t("heroAlt")}
          className="relative aspect-square overflow-hidden rounded-3xl border border-border/70 bg-cover bg-center dark:brightness-90 sm:aspect-[16/11]"
          style={{ backgroundImage: `url("${ROOM_ART}")` }}
        >
          <StaticBeDa
            locale={locale}
            look={{ glowLevel: 4 }}
            eager
            breathe
            className="absolute bottom-[4%] left-1/2 w-[58%] -translate-x-1/2 sm:w-[44%]"
          />
        </div>
        {cta}
      </header>

      <Section id="care" title={t("care.title")} body={t("care.body")}>
        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          {CARE_LOOKS.map(({ key, look }) => (
            <li key={key} className={`${TILE} flex flex-col items-center gap-1 p-2 text-center`}>
              <StaticBeDa locale={locale} look={look} className="w-full" />
              <span className="text-xs font-medium leading-snug">{t(`care.${key}`)}</span>
            </li>
          ))}
        </ul>
        <p className="text-pretty text-center text-sm text-muted-foreground">{t("care.note")}</p>
      </Section>

      <Section id="outfit" title={t("outfit.title")} body={t("outfit.body")}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {OUTFIT_LOOKS.map(({ key, look, closeUp }) => (
            <li key={key} className={`${TILE} flex flex-col items-center gap-1 p-2 text-center`}>
              <span className="block aspect-square w-full overflow-hidden">
                <StaticBeDa
                  locale={locale}
                  look={look}
                  className={closeUp ? "-ml-[25%] -mt-[12%] w-[150%]" : "mx-auto w-[86%]"}
                />
              </span>
              <span className="text-xs font-medium">{t(`outfit.${key}`)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="tree" title={t("tree.title")} body={t("tree.body")}>
        <ul className={`${TILE} grid grid-cols-3 items-end gap-2 p-3`}>
          {TREE_STAGES.map(({ key, stage }) => (
            <li key={key} className="flex flex-col items-center gap-1 text-center">
              <span aria-hidden className="relative block aspect-[200/260] w-full">
                <img
                  src={mascotAssetUrl(treePlantSrc(stage))}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full"
                />
                <img
                  src={mascotAssetUrl(treePotSrc())}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full"
                />
              </span>
              <span className="text-xs font-medium">{t(`tree.${key}`)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="lobby" title={t("lobby.title")} body={t("lobby.body")}>
        <div
          role="img"
          aria-label={t("lobby.alt")}
          className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border/70 dark:brightness-90"
        >
          <Image src="/mascot/lobby/ground.jpg" alt="" fill sizes="(min-width: 672px) 640px, 100vw" className="object-cover" />
          {LOBBY_LOOKS.map(({ look, position }) => (
            <StaticBeDa key={position} locale={locale} look={look} className={`absolute w-[28%] ${position}`} />
          ))}
        </div>
      </Section>

      <Section id="cabinet" title={t("cabinet.title")} body={t("cabinet.body")}>
        <div
          role="img"
          aria-label={t("cabinet.alt")}
          className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-border/70 bg-no-repeat dark:brightness-90"
          style={{ backgroundImage: `url("${ROOM_ART}")`, backgroundSize: "260%", backgroundPosition: "47% 22%" }}
        >
          <StaticBeDa locale={locale} className="absolute bottom-[2%] right-[3%] w-[36%]" />
        </div>
        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          {CABINET_CHIPS.map(({ key, icon: Icon }) => (
            <li key={key} className="flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-card p-3 text-center">
              <Icon className="size-5 text-primary" aria-hidden />
              <span className="text-xs font-medium leading-snug">{t(`cabinet.${key}`)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <section className="space-y-3 rounded-2xl border border-primary/30 bg-primary/[0.07] p-4 text-center">
        <h2 className="text-lg font-semibold tracking-tight">{t("final.title")}</h2>
        {cta}
        <Link
          href={ABOUT_PATH}
          className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("final.about")}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>
    </div>
  );
}
