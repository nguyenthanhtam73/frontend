"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { CabinetCompatEntry } from "@/components/cabinet/cabinet-compat-entry";
import { CabinetProductCard } from "@/components/cabinet/cabinet-product-card";
import { CabinetShelfFields } from "@/components/cabinet/cabinet-shelf-fields";
import { CabinetShelfToolbar } from "@/components/cabinet/cabinet-shelf-toolbar";
import { CosmeticIcon } from "@/components/cabinet/cosmetic-icon";
import { SavedProductInsight } from "@/components/cabinet/product-insight-card";
import { WardrobeCategorySelect, WardrobeField } from "@/components/cabinet/wardrobe-product-fields";
import { BedaCabinetListSkeleton } from "@/components/mascot/game/beda-room-sheet-skeleton";
import { Link } from "@/i18n/navigation";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import { vietnamDateKey } from "@/lib/cabinet/local-date";
import {
  buildCreateProductBody,
  buildUpdateProductBody,
  draftFromProduct,
  emptyProductDraft,
  validateProductDraft,
  type ProductDraft,
} from "@/lib/cabinet/product-form";
import { filterShelf, summarizeShelf, type ShelfFilter } from "@/lib/cabinet/usage-guide";
import { useWardrobeQuery } from "@/lib/hooks/use-wardrobe";
import { shouldShowCabinetListAfterLoad } from "@/lib/mascot/game/beda-cabinet";
import { bedaSheetAwaitingFirstPayload } from "@/lib/mascot/game/beda-sheet-cache";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";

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
  const [view, setView] = useState<"list" | "add" | "edit">(() =>
    devPreview?.mode === "add" ? "add" : "list",
  );
  const [draft, setDraft] = useState<ProductDraft>(emptyProductDraft);
  const [editId, setEditId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ShelfFilter>("all");
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const compatOpen = useRef(false);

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
    setFilter("all");
    if (!devPreview) {
      setDraft(emptyProductDraft());
      setEditId(null);
      setFormError(null);
      setDeleteError(null);
      setPendingDeleteId(null);
    }
  }, [open, devPreview]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      // Escape closes the compatibility sheet first, not the cabinet under it.
      if (event.key === "Escape" && !compatOpen.current) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const today = vietnamDateKey();
  const canSubmit = !!draft.name.trim();
  const visible = filterShelf(products, filter, today);

  function openForm(product: WardrobeProductDTO | null) {
    setDraft(product ? draftFromProduct(product) : emptyProductDraft());
    setEditId(product?.id ?? null);
    setFormError(null);
    setPendingDeleteId(null);
    setView(product ? "edit" : "add");
  }

  function closeForm() {
    setFormError(null);
    setEditId(null);
    setDraft(emptyProductDraft());
    setView("list");
  }

  async function submitForm() {
    const invalid = validateProductDraft(draft);
    if (invalid) {
      setFormError(invalid === "nameRequired" ? tc("nameRequired") : tc(`shelf.errors.${invalid}`));
      return;
    }
    if (devPreview) return;
    setSaveBusy(true);
    setFormError(null);
    try {
      if (editId) {
        await wardrobe.updateProduct(editId, buildUpdateProductBody(draft));
      } else {
        await wardrobe.createProduct(buildCreateProductBody(draft));
      }
      setFilter("all");
      closeForm();
    } catch (err) {
      if (err instanceof Error && err.message === "auth") {
        setFormError(tc("needAuth"));
        return;
      }
      if (err instanceof Error && (err.message === "premium_required" || err.message === "quota_exceeded")) {
        setFormError(tc("premiumWardrobeBody"));
        return;
      }
      setFormError(tc(editId ? "editError" : "addError"));
    } finally {
      setSaveBusy(false);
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

  const compatEntry = (
    <CabinetCompatEntry
      products={products}
      onOpenChange={(next) => {
        compatOpen.current = next;
      }}
    />
  );
  const formView = view !== "list";
  const sheetView = loadError
    ? "error"
    : formView
      ? view
      : awaitingPayload
        ? "loading"
        : products.length === 0 && showList
          ? "empty"
          : "list";

  return (
    <div className="beda-cabinet-overlay" data-testid="beda-cabinet-overlay" onClick={onClose}>
      <div
        className="beda-card beda-sheet beda-cabinet-sheet cab-theme"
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
              <CosmeticIcon kind="serum" className="beda-cabinet-title-ico" />
              {view === "edit" ? tc("editTitle") : t("game.cabinetTitle")}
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

        <div className="beda-cabinet-sheet-body" key={sheetView}>
          {!hasAuth ? (
            <div className="beda-cabinet-guest" data-testid="beda-cabinet-guest">
              <p className="beda-cabinet-lead">{tc("shelf.guestTitle")}</p>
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
          ) : formView ? (
            <CabinetSheetForm
              mode={view === "edit" ? "edit" : "add"}
              draft={draft}
              error={formError}
              today={today}
              tc={tc}
              onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
            />
          ) : products.length === 0 ? (
            <div className="cab-empty" data-testid="beda-cabinet-empty">
              <div className="cab-empty-art">
                <CosmeticIcon kind="cleanser" />
                <CosmeticIcon kind="serum" />
                <CosmeticIcon kind="moisturizer" />
              </div>
              <p className="beda-cabinet-lead">{tc("shelf.emptyTitle")}</p>
              <p className="beda-cabinet-muted">{tc("shelf.emptyBody")}</p>
              <div className="mt-3">{compatEntry}</div>
            </div>
          ) : (
            <div className="beda-cabinet-shelf">
              {compatEntry}
              <CabinetShelfToolbar summary={summarizeShelf(products, today)} filter={filter} onChange={setFilter} />
              {deleteError ? (
                <p className="beda-cabinet-inline-error" role="alert" data-testid="beda-cabinet-delete-error">
                  {deleteError}
                </p>
              ) : null}
              {visible.length === 0 && filter !== "all" ? (
                <p className="cab-empty beda-cabinet-muted" data-testid="beda-cabinet-filter-empty">
                  {tc(`shelf.filterEmpty.${filter}`)}
                </p>
              ) : (
                <ul className="cab-list" data-testid="beda-cabinet-list">
                  {visible.map((product) => (
                    <CabinetProductCard
                      key={product.id}
                      testId="beda-cabinet-row"
                      product={product}
                      today={today}
                      onSetShelfLife={devPreview ? undefined : () => openForm(product)}
                      insight={<SavedProductInsight product={product} />}
                      actions={
                        pendingDeleteId === product.id ? (
                          <div className="beda-cabinet-delete-confirm" data-testid="beda-cabinet-delete-confirm">
                            <p>{tc("shelf.deleteConfirm")}</p>
                            <div className="beda-cabinet-delete-actions">
                              <button
                                type="button"
                                className="beda-cabinet-secondary"
                                disabled={deleteBusyId === product.id}
                                onClick={() => setPendingDeleteId(null)}
                              >
                                {tc("cancel")}
                              </button>
                              <button
                                type="button"
                                className="beda-cabinet-danger"
                                data-testid="beda-cabinet-delete-confirm-btn"
                                disabled={deleteBusyId === product.id}
                                onClick={() => void confirmDelete(product)}
                              >
                                {deleteBusyId === product.id ? tc("deleting") : tc("deleteConfirmCta")}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="cab-action"
                              data-testid="beda-cabinet-edit"
                              aria-label={tc("editAria", { name: product.name })}
                              onClick={() => openForm(product)}
                            >
                              <Pencil aria-hidden />
                              {tc("editCta")}
                            </button>
                            <button
                              type="button"
                              className="cab-action"
                              data-tone="danger"
                              data-testid="beda-cabinet-delete"
                              disabled={deleteBusyId === product.id}
                              aria-label={tc("deleteAria", { name: product.name })}
                              onClick={() => setPendingDeleteId(product.id)}
                            >
                              <Trash2 aria-hidden />
                              {tc("deleteCta")}
                            </button>
                          </>
                        )
                      }
                    />
                  ))}
                </ul>
              )}
            </div>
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
          ) : formView ? (
            <div className="beda-cabinet-foot-row">
              <button
                type="button"
                className="beda-cabinet-secondary"
                data-testid="beda-cabinet-add-cancel"
                onClick={closeForm}
              >
                {tc("cancel")}
              </button>
              <button
                type="button"
                className="beda-cabinet-primary"
                data-testid="beda-cabinet-add-submit"
                disabled={!canSubmit || saveBusy || !!devPreview}
                onClick={() => void submitForm()}
              >
                {saveBusy ? tc("adding") : tc(view === "edit" ? "saveCta" : "addCta")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="beda-cabinet-primary"
              data-testid="beda-cabinet-add-open"
              disabled={!!devPreview}
              onClick={() => openForm(null)}
            >
              {tc("addTitle")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CabinetSheetForm({
  mode,
  draft,
  error,
  today,
  tc,
  onChange,
}: {
  mode: "add" | "edit";
  draft: ProductDraft;
  error: string | null;
  today: string;
  tc: ReturnType<typeof useTranslations<"cabinet">>;
  onChange: (patch: Partial<ProductDraft>) => void;
}) {
  return (
    <div className="beda-cabinet-form" data-testid="beda-cabinet-add-form" data-mode={mode}>
      <p className="beda-cabinet-muted">{tc(mode === "edit" ? "editSub" : "addSub")}</p>
      {error ? (
        <p className="beda-cabinet-inline-error" role="alert" data-testid="beda-cabinet-add-error">
          {error}
        </p>
      ) : null}
      <WardrobeField label={tc("fieldName")} htmlFor="beda-cabinet-name" required>
        <input
          id="beda-cabinet-name"
          className="cab-input"
          value={draft.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder={tc("placeholderName")}
          autoComplete="off"
          data-testid="beda-cabinet-name"
        />
      </WardrobeField>
      <WardrobeField label={tc("fieldBrand")} htmlFor="beda-cabinet-brand">
        <input
          id="beda-cabinet-brand"
          className="cab-input"
          value={draft.brand}
          onChange={(e) => onChange({ brand: e.target.value })}
          placeholder={tc("placeholderBrandOptional")}
          autoComplete="off"
          data-testid="beda-cabinet-brand"
        />
      </WardrobeField>
      <WardrobeField label={tc("fieldCategory")} htmlFor="beda-cabinet-category">
        <WardrobeCategorySelect
          id="beda-cabinet-category"
          value={draft.category}
          onChange={(category) => onChange({ category })}
        />
      </WardrobeField>
      <CabinetShelfFields idPrefix="beda-cabinet" draft={draft} onChange={onChange} today={today} />
      <WardrobeField label={tc("fieldNotes")} htmlFor="beda-cabinet-notes">
        <textarea
          id="beda-cabinet-notes"
          className="cab-input cab-textarea"
          rows={2}
          value={draft.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder={tc("placeholderNotes")}
          data-testid="beda-cabinet-notes"
        />
      </WardrobeField>
    </div>
  );
}
