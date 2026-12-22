"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { categoryLabelFor } from "@/components/cabinet/wardrobe-product-fields";
import { BedaCabinetListSkeleton } from "@/components/mascot/game/beda-room-sheet-skeleton";
import { GameIcon } from "@/components/mascot/game/icons";
import { bedaSheetAwaitingFirstPayload } from "@/lib/mascot/game/beda-sheet-cache";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import { useWardrobeQuery } from "@/lib/hooks/use-wardrobe";
import {
  buildCreateWardrobeBody,
  emptyBedaCabinetAddDraft,
  shouldShowCabinetListAfterLoad,
  validateBedaCabinetAddDraft,
  type BedaCabinetAddDraft,
} from "@/lib/mascot/game/beda-cabinet";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";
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
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const [addBusy, setAddBusy] = useState(false);

  const useLive = !devPreview;
  const hasAuth = useLive ? wardrobe.hasAuth : true;
  const awaitingPayload = useLive && bedaSheetAwaitingFirstPayload(wardrobe.data, wardrobe.isError);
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
      setAddError(tc("nameRequired"));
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
      : awaitingPayload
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
          ) : awaitingPayload ? (
            <BedaCabinetListSkeleton />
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
                  pendingDelete={pendingDeleteId === product.id}
                  deleteBusy={deleteBusyId === product.id}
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
          className="beda-cabinet-input"
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
          placeholder={tc("placeholderName")}
          autoComplete="off"
          data-testid="beda-cabinet-name"
        />
      </WardrobeField>
      <WardrobeField label={tc("fieldBrand")} htmlFor="beda-cabinet-brand">
        <input
          id="beda-cabinet-brand"
          className="beda-cabinet-input"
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
          className="beda-cabinet-input beda-cabinet-textarea"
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

function CabinetProductRow({
  product,
  tc,
  pendingDelete,
  deleteBusy,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  product: WardrobeProductDTO;
  tc: ReturnType<typeof useTranslations<"cabinet">>;
  pendingDelete: boolean;
  deleteBusy: boolean;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const categoryLabel = product.category ? categoryLabelFor(tc, product.category) : null;

  return (
    <li className="beda-cabinet-row" data-testid="beda-cabinet-row" data-product-id={product.id}>
      <div className="beda-cabinet-row-main">
        <p className="beda-cabinet-row-name">{product.name}</p>
        <p className="beda-cabinet-row-meta">
          {product.brand?.trim() || tc("brandUnknown")}
          {categoryLabel ? ` · ${categoryLabel}` : null}
        </p>
        {product.notes?.trim() ? (
          <p className="beda-cabinet-row-notes">{product.notes}</p>
        ) : null}
      </div>
      <div className="beda-cabinet-row-actions">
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
            disabled={deleteBusy}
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