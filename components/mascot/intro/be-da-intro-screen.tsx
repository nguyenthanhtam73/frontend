"use client";

import { useRef, type ReactNode } from "react";
import { House, Shirt, Users, type LucideIcon } from "lucide-react";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { gameDress, genderLook, DEFAULT_GAME_LOOK, type GamePose } from "@/lib/mascot/game/look";
import { gameRoomView } from "@/lib/mascot/game/room-view";
import { INTRO_LINE_VI, INTRO_PAGES } from "@/lib/mascot/intro";
import { defaultSnapshot, resolveBeDaView, type BeDaGender, type SkinMark } from "@/lib/mascot/model";
import { cn } from "@/lib/utils";

type IntroCopy = {
  skip: string;
  hello: string;
  pick: string;
  female: string;
  male: string;
  careTitle: string;
  careGoodTitle: string;
  careGoodCaption: string;
  careMissTitle: string;
  careMissCaption: string;
  careBody: string;
  homeTitle: string;
  roomTitle: string;
  roomBody: string;
  wardrobeTitle: string;
  wardrobeBody: string;
  lobbyTitle: string;
  lobbyBody: string;
  back: string;
  next: string;
  done: string;
  saving: string;
  retry: string;
};

const COPY: Record<"vi" | "en", IntroCopy> = {
  vi: {
    skip: "Bỏ qua",
    hello: INTRO_LINE_VI,
    pick: "Bé Da là",
    female: "Nữ",
    male: "Nam",
    careTitle: "Chăm đều sáng da, quên chăm Bé Da dỗi",
    careGoodTitle: "Chăm đều",
    careGoodCaption: "Sáng rỡ, lấp lánh",
    careMissTitle: "Quên chăm da",
    careMissCaption: "Khoanh tay dỗi bạn",
    careBody:
      "Bạn làm đều các bước chăm da, Bé Da càng sáng. Quên soi da hay bỏ bước là bé ngủ gật, khoanh tay dỗi, đội nồi, có khi xách vali luôn đó!",
    homeTitle: "Góc của bạn và Bé Da",
    roomTitle: "Phòng riêng & nhiệm vụ mỗi ngày",
    roomBody: "Làm việc nhỏ mỗi ngày để Bé Da vui.",
    wardrobeTitle: "Tủ đồ đổi trang phục",
    wardrobeBody: "Thay đồ mới cho Bé Da theo ý bạn.",
    lobbyTitle: "Sảnh chung gặp bạn bè",
    lobbyBody: "Chạm vào một người để làm quen.",
    back: "Trước",
    next: "Tiếp",
    done: "Vào thăm phòng Bé Da",
    saving: "Đang lưu…",
    retry: "Chưa lưu được. Thử lại nhé.",
  },
  en: {
    skip: "Skip",
    hello: "Bé Da will stay with you. Take good care of them, okay?",
    pick: "Bé Da is",
    female: "Female",
    male: "Male",
    careTitle: "Care and glow. Forget, and Bé Da sulks",
    careGoodTitle: "Regular care",
    careGoodCaption: "Bright and sparkly",
    careMissTitle: "Skipped care",
    careMissCaption: "Arms crossed, sulking",
    careBody:
      "Keep up your skincare steps and Bé Da glows brighter. Forget a check-in or a step and Bé Da dozes off, sulks, wears a pot, or even packs a suitcase!",
    homeTitle: "Your place with Bé Da",
    roomTitle: "Own room & daily missions",
    roomBody: "A small thing each day keeps Bé Da happy.",
    wardrobeTitle: "Wardrobe and outfits",
    wardrobeBody: "Dress Bé Da the way you like.",
    lobbyTitle: "Shared lobby with friends",
    lobbyBody: "Tap someone to say hello.",
    back: "Back",
    next: "Next",
    done: "Visit Bé Da's room",
    saving: "Saving…",
    retry: "Couldn't save. Try again.",
  },
};

export function BeDaIntroScreen({
  locale,
  marks,
  gender,
  page,
  saving = false,
  error = null,
  onGender,
  onPage,
  onFinish,
}: {
  locale: string;
  marks: readonly SkinMark[];
  gender: BeDaGender;
  page: number;
  saving?: boolean;
  error?: string | null;
  onGender: (gender: BeDaGender) => void;
  onPage: (page: number) => void;
  /** Saves the picked gender and leaves. «Bỏ qua» and the last button both call it. */
  onFinish: () => void;
}) {
  const copy = locale.toLowerCase().startsWith("en") ? COPY.en : COPY.vi;
  const index = Math.min(INTRO_PAGES.length - 1, Math.max(0, page));
  const id = INTRO_PAGES[index] ?? "hello";
  const first = index === 0;
  const last = index === INTRO_PAGES.length - 1;
  const touchX = useRef<number | null>(null);

  function go(next: number) {
    onPage(Math.min(INTRO_PAGES.length - 1, Math.max(0, next)));
  }

  return (
    // Its own scroller: the embed body is `touch-action: none`, so a short screen could not scroll.
    <section
      className="fixed inset-0 z-[60] touch-pan-y overflow-y-auto overflow-x-hidden overscroll-contain bg-[#fff1f4] text-[#3b2430]"
      data-testid="beda-intro"
      data-page={id}
      data-gender={gender}
      onTouchStart={(event) => {
        touchX.current = event.changedTouches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchX.current;
        touchX.current = null;
        if (start == null) return;
        const delta = (event.changedTouches[0]?.clientX ?? start) - start;
        if (delta > 48) go(index - 1);
        if (delta < -48) go(index + 1);
      }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] md:max-w-[600px] md:pb-10 md:pt-6">
        <header className="flex min-h-11 items-center justify-between">
          <p className="text-sm font-bold tracking-wide text-[#a85b78] md:text-base">Bé Da</p>
          <button
            type="button"
            className="-mr-1 min-h-11 rounded-full px-3 text-sm font-semibold text-[#8a5266] underline-offset-4 hover:underline disabled:opacity-60 md:text-base"
            data-testid="beda-intro-skip"
            disabled={saving}
            onClick={onFinish}
          >
            {saving && !last ? copy.saving : copy.skip}
          </button>
        </header>

        {id === "hello" ? (
          <HelloPage copy={copy} locale={locale} gender={gender} marks={marks} onGender={onGender} />
        ) : id === "care" ? (
          <CarePage copy={copy} locale={locale} gender={gender} />
        ) : (
          <HomePage copy={copy} locale={locale} gender={gender} marks={marks} />
        )}

        {error ? (
          <p className="mt-2 text-center text-sm text-[#9b3b4a]" role="alert">
            {error || copy.retry}
          </p>
        ) : null}
        <div className="flex items-center justify-center gap-2 py-3 md:py-5" aria-hidden>
          {INTRO_PAGES.map((item, dot) => (
            <span
              key={item}
              className={cn("h-2 rounded-full", dot === index ? "w-6 bg-[#e07a9a]" : "w-2 bg-[#f3c3d1]")}
            />
          ))}
        </div>
        <div className={cn("grid gap-3", first ? "grid-cols-1" : "grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]")}>
          {first ? null : (
            <button
              type="button"
              className="min-h-14 rounded-2xl bg-white text-base font-semibold text-[#6d4454] shadow-sm disabled:opacity-40"
              data-testid="beda-intro-back"
              disabled={saving}
              onClick={() => go(index - 1)}
            >
              {copy.back}
            </button>
          )}
          <button
            type="button"
            className="min-h-14 rounded-2xl bg-[#d85f86] px-3 text-base font-bold text-white shadow-md shadow-[#e07a9a]/30 disabled:opacity-60 md:text-lg"
            data-testid={last ? "beda-intro-done" : "beda-intro-next"}
            disabled={saving}
            onClick={last ? onFinish : () => go(index + 1)}
          >
            {last ? (saving ? copy.saving : copy.done) : copy.next}
          </button>
        </div>
      </div>
    </section>
  );
}

function HelloPage({
  copy,
  locale,
  gender,
  marks,
  onGender,
}: {
  copy: IntroCopy;
  locale: string;
  gender: BeDaGender;
  marks: readonly SkinMark[];
  onGender: (gender: BeDaGender) => void;
}) {
  return (
    <div className="flex flex-1 flex-col" data-testid="beda-intro-hello">
      <Stage>
        <BeDaFigure
          view={gameRoomView(introView(gender, marks))}
          locale={locale}
          dress={introDress(gender)}
          crowd
          marks
          className="w-[min(108vw,50dvh,460px)] md:w-[min(80vw,52dvh,600px)]"
        />
      </Stage>
      <h1 className="mt-3 text-balance text-center text-xl font-bold leading-snug md:mt-5 md:text-2xl">{copy.hello}</h1>
      <p className="mt-3 text-center text-sm font-semibold text-[#8a5266] md:text-base">{copy.pick}</p>
      <div className="mt-2 grid grid-cols-2 gap-3" role="group" aria-label={copy.pick}>
        <GenderButton selected={gender === "female"} onClick={() => onGender("female")} testId="beda-gender-female">
          {copy.female}
        </GenderButton>
        <GenderButton selected={gender === "male"} onClick={() => onGender("male")} testId="beda-gender-male">
          {copy.male}
        </GenderButton>
      </div>
    </div>
  );
}

function CarePage({ copy, locale, gender }: { copy: IntroCopy; locale: string; gender: BeDaGender }) {
  return (
    <div className="flex flex-1 flex-col justify-center py-2" data-testid="beda-intro-care">
      <h1 className="text-balance text-center text-2xl font-extrabold leading-tight md:text-3xl">{copy.careTitle}</h1>
      <div className="mt-4 grid max-h-[340px] min-h-[250px] flex-1 grid-cols-2 grid-rows-[minmax(0,1fr)] gap-2.5 md:mt-8 md:max-h-[480px] md:gap-4">
        <CompareCard
          testId="beda-intro-care-good"
          tone="border-[#f6c453] bg-gradient-to-b from-[#fff8df] to-[#ffe3ec]"
          title={copy.careGoodTitle}
          caption={copy.careGoodCaption}
        >
          <BeDaFigure view={glowView(gender)} locale={locale} dress={introDress(gender)} className={COMPARE_FIGURE} />
        </CompareCard>
        <CompareCard
          testId="beda-intro-care-miss"
          tone="border-[#c3b6d3] bg-gradient-to-b from-[#f4f0f8] to-[#ddd5e8]"
          title={copy.careMissTitle}
          caption={copy.careMissCaption}
        >
          <BeDaFigure view={sulkView(gender)} locale={locale} dress={introDress(gender)} className={COMPARE_FIGURE} />
        </CompareCard>
      </div>
      <p className="mt-4 text-pretty text-center text-[15px] leading-relaxed text-[#5b3a47] md:mt-6 md:text-lg">
        {copy.careBody}
      </p>
    </div>
  );
}

/** The art has wide side margins, so it is drawn larger than the card and clipped. The yawn stays off. */
const COMPARE_FIGURE = "w-[164%] max-w-none shrink-0 md:w-[140%] [&_[data-slot=fx-yawn]]:hidden";

function CompareCard({
  testId,
  tone,
  title,
  caption,
  children,
}: {
  testId: string;
  tone: string;
  title: string;
  caption: string;
  children: ReactNode;
}) {
  return (
    <figure className={cn("flex min-w-0 flex-col overflow-hidden rounded-3xl border-2 shadow-sm", tone)} data-testid={testId}>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">{children}</div>
      <figcaption className="px-1.5 pb-3 text-center">
        <p className="text-base font-extrabold leading-tight md:text-xl">{title}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-[#6d4454] md:text-base">{caption}</p>
      </figcaption>
    </figure>
  );
}

function HomePage({
  copy,
  locale,
  gender,
  marks,
}: {
  copy: IntroCopy;
  locale: string;
  gender: BeDaGender;
  marks: readonly SkinMark[];
}) {
  return (
    <div className="flex flex-1 flex-col" data-testid="beda-intro-home">
      <Stage>
        <BeDaFigure
          view={gameRoomView(introView(gender, marks))}
          locale={locale}
          dress={introDress(gender, "wave")}
          crowd
          marks
          className="w-[min(92vw,37dvh,380px)] md:w-[min(66vw,42dvh,480px)]"
        />
      </Stage>
      <h1 className="mt-3 text-balance text-center text-2xl font-extrabold leading-tight md:mt-5 md:text-3xl">
        {copy.homeTitle}
      </h1>
      <ul className="mt-3 space-y-2 md:mt-5 md:space-y-3">
        <HomeRow icon={House} title={copy.roomTitle} body={copy.roomBody} />
        <HomeRow icon={Shirt} title={copy.wardrobeTitle} body={copy.wardrobeBody} />
        <HomeRow icon={Users} title={copy.lobbyTitle} body={copy.lobbyBody} />
      </ul>
    </div>
  );
}

function HomeRow({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-sm md:px-4 md:py-3.5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#ffe4ec] text-[#c2416f] md:size-12">
        <Icon className="size-5 md:size-6" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-bold leading-snug md:text-lg">{title}</span>
        <span className="block text-[13px] leading-snug text-[#7a5563] md:text-base">{body}</span>
      </span>
    </li>
  );
}

/** Takes the spare height so the page never ends in a blank half screen. */
function Stage({ children }: { children: ReactNode }) {
  return (
    <div className="mt-1 flex flex-1 items-center justify-center overflow-hidden rounded-[2rem] bg-gradient-to-b from-white via-[#fff6f8] to-[#ffdde7]">
      {children}
    </div>
  );
}

function GenderButton({
  selected,
  onClick,
  testId,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  testId: string;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-testid={testId}
      className={cn(
        "min-h-12 rounded-2xl border-2 text-lg font-bold shadow-sm md:min-h-14",
        selected ? "border-[#d85f86] bg-[#ffe0e9] text-[#a3305b]" : "border-transparent bg-white text-[#6d4454]",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function introDress(gender: BeDaGender, pose?: GamePose) {
  return gameDress(genderLook(DEFAULT_GAME_LOOK, gender), pose);
}

function introView(gender: BeDaGender, marks: readonly SkinMark[]) {
  const snapshot = {
    ...defaultSnapshot(),
    gender,
    skinMarks: [...marks],
    isDefault: false,
    mood: "happy",
  };
  return resolveBeDaView({
    snapshot,
    missedDays: 0,
    sessionHappy: true,
    locale: "vi",
  });
}

function glowView(gender: BeDaGender) {
  const view = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), gender, isDefault: false, mood: "sparkle", glowLevel: 5 },
    missedDays: 0,
    sessionHappy: false,
    locale: "vi",
  });
  return { ...view, loadout: { ...view.loadout, roomItems: [] } };
}

/** Day 4 of the missed-day story: folded arms. The home room stickers stay off. */
function sulkView(gender: BeDaGender) {
  const view = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), gender, isDefault: false },
    missedDays: 4,
    sessionHappy: false,
    locale: "vi",
  });
  return { ...view, loadout: { ...view.loadout, roomItems: [] } };
}
