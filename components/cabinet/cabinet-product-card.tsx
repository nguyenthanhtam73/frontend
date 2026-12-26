"use client";

import { Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { CosmeticIcon } from "@/components/cabinet/cosmetic-icon";
import { usePaoHintLabel } from "@/components/cabinet/use-pao-hint-label";
import { categoryLabelFor } from "@/components/cabinet/wardrobe-product-fields";
import {
  computeShelfLife,
  formatDayMonthYear,
  remainingCopy,
  type ShelfLife,
} from "@/lib/cabinet/shelf-life";
import { CARE_STEPS, resolveCosmeticKind, resolveUsageTime } from "@/lib/cabinet/usage-guide";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";

export function CabinetProductCard({
  product,
  today,
  onSetShelfLife,
  actions,
  insight,
  testId = "cabinet-product-card",
}: {
  product: WardrobeProductDTO;
  /** Vietnam calendar day, `YYYY-MM-DD`. */
  today: string;
  /** Opens the edit form from the "add opened date" cue. Omit when the user cannot edit. */
  onSetShelfLife?: () => void;
  actions?: ReactNode;
  insight?: ReactNode;
  testId?: string;
}) {
  const t = useTranslations("cabinet");
  const kind = resolveCosmeticKind(product.category, product.name);
  const usage = resolveUsageTime(product);
  const life = computeShelfLife(product, today);
  const userTip = product.usage_tip?.trim();
  const categoryLabel = product.category ? categoryLabelFor(t, product.category) : null;

  return (
    <li
      className="cab-card"
      data-testid={testId}
      data-product-id={product.id}
      data-status={life.status}
      data-kind={kind}
    >
      <div className="cab-card-head">
        <span className="cab-card-icon">
          <CosmeticIcon kind={kind} />
        </span>
        <div className="cab-card-title">
          <p className="cab-card-name">{product.name}</p>
          <p className="cab-card-meta">
            {product.brand?.trim() || t("brandUnknown")}
            {categoryLabel ? ` · ${categoryLabel}` : null}
          </p>
        </div>
      </div>

      <div className="cab-chips">
        <span className="cab-time" data-time={usage.time} data-suggested={usage.suggested}>
          {t(`shelf.time.${usage.time}`)}
          {usage.suggested ? <small>{t("shelf.suggested")}</small> : null}
        </span>
        <span className="cab-step" data-step={CARE_STEPS[kind].step ?? "none"}>
          {t(`shelf.steps.${kind}`)}
        </span>
      </div>

      <p className="cab-tip" data-testid="cabinet-usage-tip" data-source={userTip ? "user" : "default"}>
        <Lightbulb aria-hidden />
        <span>
          <b>{userTip ? t("shelf.yourTip") : t("shelf.defaultTip")}: </b>
          {userTip || t(`shelf.tips.${kind}`)}
        </span>
      </p>

      <ShelfLifeBlock product={product} life={life} onSetShelfLife={onSetShelfLife} />

      {product.notes?.trim() ? <p className="cab-notes">{product.notes}</p> : null}
      {insight}
      {actions ? <div className="cab-card-actions">{actions}</div> : null}
    </li>
  );
}

function ShelfLifeBlock({
  product,
  life,
  onSetShelfLife,
}: {
  product: WardrobeProductDTO;
  life: ShelfLife;
  onSetShelfLife?: () => void;
}) {
  const t = useTranslations("cabinet");
  const paoHint = usePaoHintLabel(life.status === "opened" ? life.openedAt ?? undefined : undefined, product.category);
  const badge = remainingCopy(life);

  if (life.status === "untracked" || life.status === "opened") {
    return (
      <div className="cab-life" data-testid="cabinet-shelf-life">
        <p className="cab-life-line">
          {life.openedAt
            ? t("shelf.openedOnly", { date: formatDayMonthYear(life.openedAt), days: life.daysUsed ?? 0 })
            : product.pao_months
              ? t("shelf.needsOpened", { months: product.pao_months })
              : t("shelf.untracked")}
        </p>
        {paoHint ? <p className="cab-life-sub">{paoHint}</p> : null}
        {onSetShelfLife ? (
          <button type="button" className="cab-life-cue" onClick={onSetShelfLife}>
            {life.openedAt ? t("shelf.setPaoCue") : t("shelf.addOpenedCue")}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="cab-life" data-testid="cabinet-shelf-life">
      <div className="cab-life-head">
        <span className="cab-life-line">
          {life.openedAt
            ? t("shelf.openedOn", { date: formatDayMonthYear(life.openedAt) })
            : t("shelf.notOpened")}
        </span>
        {badge ? (
          <span className="cab-badge" data-status={life.status}>
            {"values" in badge ? t(badge.key, badge.values) : t(badge.key)}
          </span>
        ) : null}
      </div>
      {life.remainingRatio != null ? (
        <span
          className="cab-progress"
          data-status={life.status}
          role="progressbar"
          aria-label={t("shelf.progressAria")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(life.remainingRatio * 100)}
        >
          <span style={{ width: `${Math.max(life.remainingRatio * 100, 4)}%` }} />
        </span>
      ) : null}
      <p className="cab-life-sub">
        {life.deadlineSource === "printed"
          ? t("shelf.printedExpiry", { date: formatDayMonthYear(life.deadline!) })
          : t("shelf.bestBefore", { date: formatDayMonthYear(life.deadline!) })}
        {life.daysUsed != null ? ` · ${t("shelf.daysUsed", { days: life.daysUsed })}` : null}
      </p>
    </div>
  );
}
