"use client";

import { CalendarClock } from "lucide-react";
import { useTranslations } from "next-intl";

import { usePaoHintLabel } from "@/components/cabinet/use-pao-hint-label";
import { clampOpenedDate } from "@/lib/cabinet/local-date";
import {
  clampUsageTip,
  PAO_CHOICES,
  USAGE_TIP_MAX,
  usageTipLength,
  type ProductDraft,
} from "@/lib/cabinet/product-form";
import {
  addCalendarMonths,
  computeShelfLife,
  formatDayMonthYear,
  type ShelfLife,
} from "@/lib/cabinet/shelf-life";
import { resolveCosmeticKind, suggestedUsageTime } from "@/lib/cabinet/usage-guide";

const USAGE_TIMES = ["morning", "evening", "both"] as const;

const QUICK_OPENED = [
  { key: "quickToday", monthsAgo: 0 },
  { key: "quickOneMonth", monthsAgo: 1 },
  { key: "quickThreeMonths", monthsAgo: 3 },
] as const;

/** Opened date, shelf life, time of day and usage tip — shared by every add and edit form. */
export function CabinetShelfFields({
  idPrefix,
  draft,
  onChange,
  today,
  disabled,
}: {
  idPrefix: string;
  draft: ProductDraft;
  onChange: (patch: Partial<ProductDraft>) => void;
  /** Vietnam calendar day, `YYYY-MM-DD`. */
  today: string;
  disabled?: boolean;
}) {
  const t = useTranslations("cabinet");
  const kind = resolveCosmeticKind(draft.category, draft.name);
  const suggested = suggestedUsageTime(kind, draft.name);
  const life = computeShelfLife(
    { opened_at: draft.openedAt, pao_months: draft.paoMonths, expires_at: draft.expiresAt },
    today,
  );
  const paoHint = usePaoHintLabel(draft.openedAt, draft.category);
  const paoChoices: number[] = [...PAO_CHOICES];
  if (draft.paoMonths !== null && !paoChoices.includes(draft.paoMonths)) paoChoices.push(draft.paoMonths);

  return (
    <>
      <fieldset className="cab-group" disabled={disabled}>
        <legend className="cab-group-title">{t("shelf.shelfLifeGroup")}</legend>

        <div className="cab-field">
          <label className="cab-label" htmlFor={`${idPrefix}-opened`}>
            {t("fieldOpenedAt")}
          </label>
          <input
            id={`${idPrefix}-opened`}
            type="date"
            className="cab-input"
            max={today}
            value={draft.openedAt}
            onChange={(e) => onChange({ openedAt: clampOpenedDate(e.target.value, today) })}
          />
          <div className="cab-options cab-options-quick">
            {QUICK_OPENED.map((quick) => {
              const value = addCalendarMonths(today, -quick.monthsAgo)!;
              const active = draft.openedAt === value;
              return (
                <button
                  key={quick.key}
                  type="button"
                  className="cab-option"
                  data-testid={`${idPrefix}-opened-${quick.key}`}
                  aria-pressed={active}
                  onClick={() => onChange({ openedAt: active ? "" : value })}
                >
                  {t(`shelf.${quick.key}`)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="cab-field" role="group" aria-labelledby={`${idPrefix}-pao-label`}>
          <span className="cab-label" id={`${idPrefix}-pao-label`}>
            {t("shelf.paoLabel")}
          </span>
          <div className="cab-options cab-options-pao">
            {paoChoices.map((months) => {
              const active = draft.paoMonths === months;
              return (
                <button
                  key={months}
                  type="button"
                  className="cab-option"
                  data-testid={`${idPrefix}-pao-${months}`}
                  aria-pressed={active}
                  onClick={() => onChange({ paoMonths: active ? null : months })}
                >
                  {t("shelf.paoChip", { months })}
                </button>
              );
            })}
          </div>
          <p className="cab-help">{t("shelf.paoHelp")}</p>
        </div>

        <div className="cab-field">
          <label className="cab-label" htmlFor={`${idPrefix}-expires`}>
            {t("shelf.expiresLabel")}
          </label>
          <div className="cab-input-row">
            <input
              id={`${idPrefix}-expires`}
              type="date"
              className="cab-input"
              value={draft.expiresAt}
              onChange={(e) => onChange({ expiresAt: e.target.value })}
            />
            {draft.expiresAt ? (
              <button type="button" className="cab-option" onClick={() => onChange({ expiresAt: "" })}>
                {t("shelf.expiresClear")}
              </button>
            ) : null}
          </div>
        </div>

        <ShelfPreview life={life} />
        {!life.deadline && paoHint ? (
          <p className="cab-help" data-testid="wardrobe-opened-pao">
            {paoHint}
          </p>
        ) : null}
      </fieldset>

      <fieldset className="cab-group" disabled={disabled}>
        <legend className="cab-group-title">{t("shelf.usageGroup")}</legend>

        <div className="cab-field" role="group" aria-labelledby={`${idPrefix}-time-label`}>
          <span className="cab-label" id={`${idPrefix}-time-label`}>
            {t("shelf.usageTimeLabel")}
          </span>
          <div className="cab-segments">
            {USAGE_TIMES.map((time) => {
              const active = draft.usageTime === time;
              return (
                <button
                  key={time}
                  type="button"
                  className="cab-segment"
                  data-testid={`${idPrefix}-time-${time}`}
                  aria-pressed={active}
                  onClick={() => onChange({ usageTime: active ? "" : time })}
                >
                  {t(`shelf.time.${time}`)}
                </button>
              );
            })}
          </div>
          {draft.usageTime === "" ? (
            <p className="cab-help">{t("shelf.usageTimeHint", { time: t(`shelf.time.${suggested}`) })}</p>
          ) : null}
        </div>

        <div className="cab-field">
          <label className="cab-label" htmlFor={`${idPrefix}-tip`}>
            {t("shelf.usageTipLabel")}
          </label>
          <textarea
            id={`${idPrefix}-tip`}
            className="cab-input cab-textarea"
            rows={3}
            value={draft.usageTip}
            placeholder={t(`shelf.tips.${kind}`)}
            aria-describedby={`${idPrefix}-tip-count`}
            onChange={(e) => onChange({ usageTip: clampUsageTip(e.target.value) })}
          />
          <p className="cab-help cab-count" id={`${idPrefix}-tip-count`}>
            {usageTipLength(draft.usageTip)}/{USAGE_TIP_MAX}
          </p>
        </div>
      </fieldset>
    </>
  );
}

function ShelfPreview({ life }: { life: ShelfLife }) {
  const t = useTranslations("cabinet");
  if (!life.deadline || life.daysRemaining == null) return null;
  const date = formatDayMonthYear(life.deadline);
  const text =
    life.daysRemaining < 0
      ? t("shelf.previewOverdue", { date, days: -life.daysRemaining })
      : life.daysRemaining === 0
        ? t("shelf.previewToday", { date })
        : life.monthsRemaining != null
          ? t("shelf.previewMonths", { date, months: life.monthsRemaining })
          : t("shelf.previewDays", { date, days: life.daysRemaining });

  return (
    <p className="cab-preview" data-testid="cabinet-shelf-preview" data-status={life.status} role="status">
      <CalendarClock aria-hidden />
      <span>{text}</span>
    </p>
  );
}
