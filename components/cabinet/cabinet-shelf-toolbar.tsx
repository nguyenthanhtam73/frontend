"use client";

import { useTranslations } from "next-intl";

import { SHELF_FILTERS, type ShelfFilter, type ShelfSummary } from "@/lib/cabinet/usage-guide";

/** Totals plus one-tap views for the morning shelf, the evening shelf and expiring items. */
export function CabinetShelfToolbar({
  summary,
  filter,
  onChange,
}: {
  summary: ShelfSummary;
  filter: ShelfFilter;
  onChange: (next: ShelfFilter) => void;
}) {
  const t = useTranslations("cabinet");
  const attention = summary.soon + summary.expired;

  return (
    <div className="cab-toolbar">
      <p className="cab-summary" data-testid="cabinet-summary">
        <span className="cab-summary-item">{t("shelf.summaryTotal", { n: summary.total })}</span>
        {summary.soon > 0 ? (
          <span className="cab-summary-item" data-status="soon">
            {t("shelf.summarySoon", { n: summary.soon })}
          </span>
        ) : null}
        {summary.expired > 0 ? (
          <span className="cab-summary-item" data-status="expired">
            {t("shelf.summaryExpired", { n: summary.expired })}
          </span>
        ) : null}
      </p>

      <div className="cab-filters" role="group" aria-label={t("shelf.filtersAria")}>
        {SHELF_FILTERS.map((id) => (
          <button
            key={id}
            type="button"
            className="cab-filter"
            data-testid={`cabinet-filter-${id}`}
            aria-pressed={filter === id}
            onClick={() => onChange(id)}
          >
            {t(`shelf.filters.${id}`)}
            {id === "attention" && attention > 0 ? <span className="cab-filter-count">{attention}</span> : null}
          </button>
        ))}
      </div>

      {filter === "morning" || filter === "evening" ? (
        <p className="cab-order-hint">{t("shelf.orderHint")}</p>
      ) : null}
    </div>
  );
}
