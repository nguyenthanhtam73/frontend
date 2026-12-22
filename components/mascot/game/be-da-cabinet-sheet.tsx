"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { categoryLabelFor } from "@/components/cabinet/wardrobe-product-fields";
import { GameIcon } from "@/components/mascot/game/icons";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import { useWardrobeQuery } from "@/lib/hooks/use-wardrobe";
import {
  buildCreateWardrobeBody,
  buildStatusPatchBody,
  emptyBedaCabinetAddDraft,
  productUsageStatus,
  shouldShowCabinetListAfterLoad,
  validateBedaCabinetAddDraft,
  type BedaCabinetAddDraft,
} from "@/lib/mascot/game/beda-cabinet";
import type { WardrobeProductDTO, WardrobeUsageStatus } from "@/lib/types/wardrobe";
import { WARDROBE_USAGE_STATUSES } from "@/lib/types/wardrobe";
import { Link } from "@/i18n/navigation";

import { WardrobeCategorySelect, WardrobeField, wardrobeInputClass } from "@/components/cabinet/wardrobe-product-fields";

export type BedaCabinetDevPreview =
  | { mode: "list"; products: WardrobeProductDTO[] }
  | { mode: "empty" }
  | { mode: "load_error" }
  | { mode: "add" };

export function BeDaCabinetSheet({
  open,
  devPreview,
  onClose,
}: {
  open: boolean;
  devPreview?: BedaCabinetDevPreview;
  onClose: () => void;
}) {
  const t = useTranslations("mascot");
  const tc = useTranslations("cabinet");
  const wardrobe = useWardrobeQuery();
  const [view, setView] = useState<"list" | "add">(() =>
    devPreview?.mode === "add" ? "add" : "list",
  );
  const [addDraft, setAddDraft] = useState<BedaCabinetAddDraft>(() => emptyBedaCabinetAddDraft());
  const [addError, setAddError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const [addBusy, setAddBusy] = useState(false);

  const useLive = !devPreview;
  const hasAuth = useLive ? wardrobe.hasAuth : true;
  const loadPending = useLive && wardrobe.isLoading;
  const loadError =
    devPreview?.mode === "load_error" || (useLive && wardrobe.isError);
  const showList = shouldShowCabinetListAfterLoad({ loadError });

  const products = useMemo(() => {
    if (devPreview?.mode === "list") return devPreview.products;
    if (devPreview?.mode === "empty" || devPreview?.mode === "load_error" || devPreview?.mode === "add") {
      return [];
    }
    return wardrobe.products;
  }, [devPreview, wardrobe.products]);

  useEffect(() => {
    if (!open) return;
    setView(devPreview?.mode === "add" ? "add" : "list");
    if (!devPreview) {
      setAddDraft(emptyBedaCabinetAddDraft());
      setAddError(null);
      setStatusError(null);
      setDeleteError(null);
      setPendingDeleteId(null);
    }
  }, [open, devPreview]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const validation = validateBedaCabinetAddDraft(addDraft);

  async function submitAdd() {
    if (!validation.ok) {
      setAddError(validation.reason === "name" ? tc("nameRequired") : tc("brandRequired"));
      return;
    }
    if (devPreview) return;
    setAddBusy(true);
    setAddError(null);
    try {
      await wardrobe.createProduct(buildCreateWardrobeBody(addDraft));
      setAddDraft(emptyBedaCabinetAddDraft());
      setView("list");
    } catch (err) {
      if (err instanceof Error && err.message === "auth") {
        setAddError(tc("needAuth"));
        return;
      }
      if (err instanceof Error && (err.message === "premium_required" || err.message === "quota_exceeded")) {
        setAddError(tc("addError"));
        return;
      }
      setAddError(tc("addError"));
    } finally {
      setAddBusy(false);
    }
  }

  async function changeStatus(product: WardrobeProductDTO, usage_status: WardrobeUsageStatus) {
    if (devPreview) return;
    if (productUsageStatus(product) === usage_status) return;
    setStatusBusyId(product.id);
    setStatusError(null);
    try {
      await wardrobe.updateProduct(product.id, buildStatusPatchBody(product, usage_status));
    } catch {
      setStatusError(t("game.cabinetStatusError"));
    } finally {
      setStatusBusyId(null);
    }
  }

  async function confirmDelete(product: WardrobeProductDTO) {
    if (devPreview) return;
    setDeleteBusyId(product.id);
    setDeleteError(null);
    try {
      await wardrobe.deleteProduct(product.id);
      setPendingDeleteId(null);
    } catch {
      setDeleteError(tc("deleteError"));
    } finally {
      setDeleteBusyId(null);
    }
  }

  const retryLoad = () => {
    void wardrobe.refetch();
  };

  if (!open) return null;

  const sheetView = loadError
    ? "error"
    : view === "add"
      ? "add"
      : loadPending
        ? "loading"
        : products.length === 0 && showList
          ? "empty"
          : "list";

  return (
    <div className="beda-cabinet-overlay" data-testid="beda-cabinet-overlay" onClick={onClose}>
      <div
        className="beda-card beda-sheet beda-cabinet-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("game.cabinetTitle")}
        data-testid="beda-cabinet-sheet"
        data-cabinet-view={sheetView}
        onClick={(event) => event.stopPropagation()}
      >
        <span className="beda-sheet-handle" aria-hidden />
        <div className="beda-cabinet-sheet-top">
          <div className="beda-sheet-head">
            <h2>
              <GameIcon name="wardrobe" className="beda-ico-sm" />
              {t("game.cabinetTitle")}
            </h2>
            <button
              type="button"
              className="beda-sheet-x"
              data-testid="beda-cabinet-close"
              aria-label={t("game.careClose")}
              onClick={onClose}
            >
              <svg viewBox="0 0 32 32" className="beda-ico-sm" aria-hidden>
                <path d="M9 9l14 14M23 9 9 23" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        <div className="beda-cabinet-sheet-body">
          {!hasAuth ? (
            <div className="beda-cabinet-guest" data-testid="beda-cabinet-guest">
              <p className="beda-cabinet-lead">{tc("guestTitle")}</p>
              <p className="beda-cabinet-muted">{tc("guestBody")}</p>
              <Link
                href={buildAuthHrefWithNext("/login", "/goc-binh-yen/game")}
                className="beda-cabinet-link-cta"
                data-testid="beda-cabinet-sign-in"
              >
                {tc("signIn")}
              </Link>
            </div>
          ) : loadPending ? (
            <p className="beda-cabinet-muted" data-testid="beda-cabinet-loading">
              {t("game.cabinetLoading")}
            </p>
          ) : loadError ? (
            <div className="beda-cabinet-error" data-testid="beda-cabinet-load-error">
              <p>{t("game.cabinetLoadError")}</p>
            </div>
          ) : view === "add" ? (
            <CabinetAddForm
              draft={addDraft}
              addError={addError}
              tc={tc}
              onChange={setAddDraft}
            />
          ) : products.length === 0 ? (
            <div className="beda-cabinet-empty" data-testid="beda-cabinet-empty">
              <p className="beda-cabinet-lead">{tc("emptyTitle")}</p>
              <p className="beda-cabinet-muted">{tc("emptyBodyMobile")}</p>
            </div>
          ) : (
            <ul className="beda-cabinet-list" data-testid="beda-cabinet-list">
              {statusError ? (
                <li className="beda-cabinet-inline-error" role="alert" data-testid="beda-cabinet-status-error">
                  {statusError}
                </li>
              ) : null}
              {deleteError ? (
                <li className="beda-cabinet-inline-error" role="alert" data-testid="beda-cabinet-delete-error">
                  {deleteError}
                </li>
              ) : null}
              {products.map((product) => (
                <CabinetProductRow
                  key={product.id}
                  product={product}
                  tc={tc}
                  t={t}
                  pendingDelete={pendingDeleteId === product.id}
                  statusBusy={statusBusyId === product.id}
                  deleteBusy={deleteBusyId === product.id}
                  onStatusChange={(status) => void changeStatus(product, status)}
                  onAskDelete={() => setPendingDeleteId(product.id)}
                  onCancelDelete={() => setPendingDeleteId(null)}
                  onConfirmDelete={() => void confirmDelete(product)}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="beda-cabinet-sheet-foot">
          {!hasAuth ? null : loadError ? (
            <button
              type="button"
              className="beda-routine-retry"
              data-testid="beda-cabinet-retry-load"
              onClick={retryLoad}
            >
              {t("game.tryAgain")}
            </button>
          ) : view === "add" ? (
            <div className="beda-cabinet-foot-row">
              <button
                type="button"
                className="beda-cabinet-secondary"
                data-testid="beda-cabinet-add-cancel"
                onClick={() => {
                  setAddError(null);
                  setView("list");
                }}
              >
                {tc("cancel")}
              </button>
              <button
                type="button"
                className="beda-cabinet-primary"
                data-testid="beda-cabinet-add-submit"
                disabled={!validation.ok || addBusy || !!devPreview}
                onClick={() => void submitAdd()}
              >
                {addBusy ? tc("adding") : tc("addCta")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="beda-cabinet-primary"
              data-testid="beda-cabinet-add-open"
              disabled={!!devPreview}
              onClick={() => {
                setAddError(null);
                setView("add");
              }}
            >
              {tc("addTitle")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CabinetAddForm({
  draft,
  addError,
  tc,
  onChange,
}: {
  draft: BedaCabinetAddDraft;
  addError: string | null;
  tc: ReturnType<typeof useTranslations<"cabinet">>;
  onChange: (next: BedaCabinetAddDraft) => void;
}) {
  return (
    <div className="beda-cabinet-form" data-testid="beda-cabinet-add-form">
      <p className="beda-cabinet-lead">{tc("addSub")}</p>
      {addError ? (
        <p className="beda-cabinet-inline-error" role="alert" data-testid="beda-cabinet-add-error">
          {addError}
        </p>
      ) : null}
      <WardrobeField label={tc("fieldName")} htmlFor="beda-cabinet-name" required>
        <input
          id="beda-cabinet-name"
          className={wardrobeInputClass}
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
          placeholder={tc("placeholderName")}
          autoComplete="off"
          data-testid="beda-cabinet-name"
        />
      </WardrobeField>
      <WardrobeField label={tc("fieldBrand")} htmlFor="beda-cabinet-brand" required>
        <input
          id="beda-cabinet-brand"
          className={wardrobeInputClass}
          value={draft.brand}
          onChange={(e) => onChange({ ...draft, brand: e.target.value })}
          placeholder={tc("placeholderBrandOptional")}
          autoComplete="off"
          data-testid="beda-cabinet-brand"
        />
      </WardrobeField>
      <WardrobeField label={tc("fieldCategory")} htmlFor="beda-cabinet-category">
        <WardrobeCategorySelect
          id="beda-cabinet-category"
          value={draft.category}
          onChange={(category) => onChange({ ...draft, category })}
        />
      </WardrobeField>
      <WardrobeField label={tc("fieldNotes")} htmlFor="beda-cabinet-notes">
        <textarea
          id="beda-cabinet-notes"
          className={`${wardrobeInputClass} min-h-[4.5rem] resize-y`}
          rows={2}
          value={draft.notes}
          onChange={(e) => onChange({ ...draft, notes: e.target.value })}
          placeholder={tc("placeholderNotes")}
          data-testid="beda-cabinet-notes"
        />
      </WardrobeField>
    </div>
  );
}

function statusLabel(t: ReturnType<typeof useTranslations<"mascot">>, status: WardrobeUsageStatus) {
  if (status === "empty") return t("game.cabinetStatusEmpty");
  if (status === "stopped") return t("game.cabinetStatusStopped");
  return t("game.cabinetStatusActive");
}

function CabinetProductRow({
  product,
  tc,
  t,
  pendingDelete,
  statusBusy,
  deleteBusy,
  onStatusChange,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  product: WardrobeProductDTO;
  tc: ReturnType<typeof useTranslations<"cabinet">>;
  t: ReturnType<typeof useTranslations<"mascot">>;
  pendingDelete: boolean;
  statusBusy: boolean;
  deleteBusy: boolean;
  onStatusChange: (status: WardrobeUsageStatus) => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const usage = productUsageStatus(product);
  const categoryLabel = product.category ? categoryLabelFor(tc, product.category) : null;

  return (
    <li className="beda-cabinet-row" data-testid="beda-cabinet-row" data-product-id={product.id}>
      <div className="beda-cabinet-row-main">
        <p className="beda-cabinet-row-name">{product.name}</p>
        <p className="beda-cabinet-row-meta">
          {product.brand?.trim() || tc("brandUnknown")}
          {categoryLabel ? ` · ${categoryLabel}` : null}
        </p>
        <span
          className={`beda-cabinet-status is-${usage}`}
          data-testid="beda-cabinet-status-badge"
        >
          {statusLabel(t, usage)}
        </span>
      </div>
      <div className="beda-cabinet-row-actions">
        <label className="beda-cabinet-status-label">
          <span className="sr-only">{t("game.cabinetStatusLabel")}</span>
          <select
            className="beda-cabinet-status-select"
            value={usage}
            disabled={statusBusy || deleteBusy}
            data-testid="beda-cabinet-status-select"
            onChange={(e) => onStatusChange(e.target.value as WardrobeUsageStatus)}
          >
            {WARDROBE_USAGE_STATUSES.map((id) => (
              <option key={id} value={id}>
                {statusLabel(t, id)}
              </option>
            ))}
          </select>
        </label>
        {pendingDelete ? (
          <div className="beda-cabinet-delete-confirm" data-testid="beda-cabinet-delete-confirm">
            <p>{tc("deleteTitle")}</p>
            <div className="beda-cabinet-delete-actions">
              <button
                type="button"
                className="beda-cabinet-secondary"
                disabled={deleteBusy}
                onClick={onCancelDelete}
              >
                {tc("cancel")}
              </button>
              <button
                type="button"
                className="beda-cabinet-danger"
                data-testid="beda-cabinet-delete-confirm-btn"
                disabled={deleteBusy}
                onClick={onConfirmDelete}
              >
                {deleteBusy ? tc("deleting") : tc("deleteConfirmCta")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="beda-cabinet-danger-ghost"
            data-testid="beda-cabinet-delete"
            disabled={statusBusy}
            aria-label={tc("deleteAria", { name: product.name })}
            onClick={onAskDelete}
          >
            {tc("deleteCta")}
          </button>
        )}
      </div>
    </li>
  );
}