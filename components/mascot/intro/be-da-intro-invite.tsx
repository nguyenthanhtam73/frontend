"use client";

import { X } from "lucide-react";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { Link } from "@/i18n/navigation";
import { DEFAULT_GAME_LOOK, gameDress, genderLook } from "@/lib/mascot/game/look";
import { BEDA_INTRO_PATH } from "@/lib/mascot/intro";
import { defaultSnapshot, resolveBeDaView, type BeDaGender, type SkinMark } from "@/lib/mascot/model";

const COPY = {
  vi: { line: "Bé Da của bạn đang chờ trong phòng", action: "Gặp Bé Da ngay", later: "Để sau" },
  en: { line: "Your Bé Da is waiting in the room", action: "Meet Bé Da", later: "Later" },
} as const;

/** The whole card opens the intro. The close button sits above that stretched link. */
export function BeDaIntroInvite({
  locale,
  gender,
  marks,
  onDismiss,
}: {
  locale: string;
  gender: BeDaGender;
  marks: readonly SkinMark[];
  onDismiss: () => void;
}) {
  const copy = locale.toLowerCase().startsWith("en") ? COPY.en : COPY.vi;
  const view = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), gender, skinMarks: [...marks], isDefault: false },
    missedDays: 0,
    sessionHappy: true,
    locale,
  });

  return (
    <aside
      className="relative mx-auto mb-4 flex w-full items-center gap-3 rounded-3xl border-2 border-[#f3b8ca] bg-gradient-to-br from-[#fff6f8] to-[#ffe0e9] p-3 pr-11 text-[#3b2430] shadow-md sm:max-w-md"
      data-testid="beda-intro-invite"
      aria-label={copy.line}
    >
      <span className="relative block size-20 shrink-0 overflow-hidden rounded-full bg-white" aria-hidden>
        <BeDaFigure
          view={view}
          locale={locale}
          dress={gameDress(genderLook(DEFAULT_GAME_LOOK, gender))}
          crowd
          marks
          className="!absolute left-[-28px] top-[-24px] w-[136px]"
        />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-pretty text-[15px] font-bold leading-snug">{copy.line}</p>
        <Link
          href={BEDA_INTRO_PATH}
          className="mt-2 inline-flex min-h-11 items-center rounded-full bg-[#c2416f] px-5 text-sm font-bold text-white shadow-sm after:absolute after:inset-0 after:rounded-3xl"
          data-testid="beda-intro-invite-open"
        >
          {copy.action}
        </Link>
      </div>
      <button
        type="button"
        className="absolute right-1 top-1 z-10 flex size-10 items-center justify-center rounded-full text-[#8a5266] hover:bg-white/70"
        aria-label={copy.later}
        data-testid="beda-intro-invite-close"
        onClick={onDismiss}
      >
        <X className="size-5" aria-hidden />
      </button>
    </aside>
  );
}
