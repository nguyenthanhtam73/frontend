"use client";

import type { CSSProperties, Ref } from "react";
import { useTranslations } from "next-intl";
import { Check, Moon, Sun, X } from "lucide-react";

import { Link } from "@/i18n/navigation";
import {
  pendingSteps,
  type ChipMood,
  type ChipNotice,
  type ChipProgress,
  type SessionCount,
} from "@/lib/mascot/diary-chip";

export function BeDaChipPopover({
  ref,
  id,
  mood,
  line,
  notice,
  progress,
  style,
  onClose,
  onCollapse,
}: {
  ref: Ref<HTMLDivElement>;
  id: string;
  mood: ChipMood;
  line: string;
  notice: ChipNotice | null;
  progress: ChipProgress | null;
  style: CSSProperties;
  onClose: () => void;
  onCollapse: () => void;
}) {
  const t = useTranslations("mascot");
  const titleId = `${id}-title`;

  return (
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-testid="be-da-chip-popover"
      className="be-da-popover"
      style={style}
    >
      <div className="flex items-start justify-between gap-2">
        <p id={titleId} className="pt-1 text-sm font-extrabold">
          {t(`chip.mood.${mood}`)}
        </p>
        <button
          type="button"
          data-testid="be-da-chip-close"
          aria-label={t("chip.close")}
          onClick={onClose}
          className="-mr-1.5 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-full text-[#8a6170] outline-none hover:bg-[#fde8ec] focus-visible:ring-2 focus-visible:ring-[#e07a9a] dark:text-[#d9c3cc] dark:hover:bg-white/10"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <p className="mt-1 text-sm leading-snug text-pretty">{line}</p>
      {notice ? (
        <p
          data-testid="be-da-chip-notice"
          data-notice={notice}
          className="mt-1.5 flex items-center gap-2 rounded-xl bg-[#fde8ec] px-2.5 py-1.5 text-xs font-bold text-[#8c2f4f] dark:bg-[#f48fb1]/15 dark:text-[#ffc6da]"
        >
          <span className="size-2 shrink-0 rounded-full bg-[#e5487a]" aria-hidden />
          {t(`chip.notice.${notice}`, { count: pendingSteps(progress) })}
        </p>
      ) : null}

      <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-[#8a6170] dark:text-[#b9c7cc]">
        {t("chip.today")}
      </p>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <Session name="morning" count={progress?.morning ?? null} />
        <Session name="evening" count={progress?.evening ?? null} />
      </div>

      <Link
        href="/be-da"
        data-testid="be-da-chip-room"
        className="mt-2 flex min-h-11 items-center justify-center rounded-full bg-[#b83b69] px-4 text-sm font-extrabold text-white outline-none hover:bg-[#a23059] focus-visible:ring-2 focus-visible:ring-[#e07a9a] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent dark:bg-[#f7a8c4] dark:text-[#3d1426] dark:hover:bg-[#fbbdd3]"
      >
        {t("chip.room")}
      </Link>
      <button
        type="button"
        data-testid="be-da-chip-collapse"
        onClick={onCollapse}
        className="mt-0.5 flex min-h-10 w-full items-center justify-center rounded-full text-sm font-bold text-[#7a5563] outline-none hover:bg-[#fde8ec]/70 focus-visible:ring-2 focus-visible:ring-[#e07a9a] dark:text-[#d9c3cc] dark:hover:bg-white/10"
      >
        {t("chip.collapse")}
      </button>
    </div>
  );
}

function Session({ name, count }: { name: "morning" | "evening"; count: SessionCount | null }) {
  const t = useTranslations("mascot");
  const Icon = name === "morning" ? Sun : Moon;
  const done = !!count && count.total > 0 && count.done >= count.total;
  const percent = count && count.total > 0 ? Math.round((Math.min(count.done, count.total) / count.total) * 100) : 0;

  return (
    <div
      data-testid={`be-da-chip-${name}`}
      className="rounded-2xl border border-[#f3dcc8] bg-white/70 px-2.5 py-1.5 dark:border-white/10 dark:bg-white/5"
    >
      <p className="flex items-center gap-1.5 text-xs font-bold">
        <Icon className="size-3.5 text-[#c77d1e] dark:text-[#ffd58a]" aria-hidden />
        {t(`chip.${name}`)}
        {done ? <Check className="ml-auto size-3.5 text-[#1f8a70] dark:text-[#7fe0c3]" aria-hidden /> : null}
      </p>
      <p className="mt-1 text-xs text-[#6f5660] dark:text-[#b9c7cc]">
        {!count
          ? t("chip.unknown")
          : count.total === 0
            ? t("chip.noSteps")
            : t("chip.count", { done: count.done, total: count.total })}
      </p>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#f4e3d6] dark:bg-white/10" aria-hidden>
        <span
          className="block h-full rounded-full bg-[#4eaea0] dark:bg-[#7fe0c3]"
          style={{ width: `${percent}%` }}
        />
      </span>
    </div>
  );
}
