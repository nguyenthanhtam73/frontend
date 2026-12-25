"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { CabinetShelfFields } from "@/components/cabinet/cabinet-shelf-fields";
import {
  WardrobeCategorySelect,
  WardrobeField,
  wardrobeInputClass,
} from "@/components/cabinet/wardrobe-product-fields";
import { useWardrobe } from "@/components/cabinet/wardrobe-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { vietnamDateKey } from "@/lib/cabinet/local-date";
import {
  buildUpdateProductBody,
  draftFromProduct,
  emptyProductDraft,
  validateProductDraft,
  type ProductDraft,
} from "@/lib/cabinet/product-form";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";

export function WardrobeProductEditDialog({
  product,
  open,
  onOpenChange,
}: {
  product: WardrobeProductDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("cabinet");
  const { updateProduct, isUpdating } = useWardrobe();
  const toast = useToast();
  const [draft, setDraft] = useState<ProductDraft>(emptyProductDraft);
  const patchDraft = (patch: Partial<ProductDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const [formError, setFormError] = useState<string | null>(null);
  const openedDateMax = vietnamDateKey();

  useEffect(() => {
    if (!product || !open) return;
    setDraft(draftFromProduct(product));
    setFormError(null);
  }, [product, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setFormError(null);
    const invalid = validateProductDraft(draft);
    if (invalid) {
      setFormError(invalid === "nameRequired" ? t("nameRequired") : t(`shelf.errors.${invalid}`));
      return;
    }
    try {
      await updateProduct(product.id, buildUpdateProductBody(draft));
      toast.success(t("editSuccess"));
      onOpenChange(false);
    } catch (err) {
      if (err instanceof Error && err.message === "auth") {
        setFormError(t("needAuth"));
        return;
      }
      if (err instanceof Error && (err.message === "premium_required" || err.message === "quota_exceeded")) {
        setFormError(t("managePremiumRequired"));
        return;
      }
      toast.error(t("editError"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="cab-theme max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-3xl">
        <DialogHeader>
          <DialogTitle>{t("editTitle")}</DialogTitle>
          <DialogDescription>{t("editSub")}</DialogDescription>
        </DialogHeader>

        {/* A saved future date must not block edits to the other fields. */}
        <form className="space-y-3" noValidate onSubmit={(e) => void handleSubmit(e)}>
          <WardrobeField label={t("fieldName")} htmlFor="wardrobe-edit-name" required>
            <input
              id="wardrobe-edit-name"
              className={wardrobeInputClass}
              value={draft.name}
              onChange={(e) => patchDraft({ name: e.target.value })}
              placeholder={t("placeholderName")}
              autoComplete="off"
            />
          </WardrobeField>

          <WardrobeField label={t("fieldBrand")} htmlFor="wardrobe-edit-brand">
            <input
              id="wardrobe-edit-brand"
              className={wardrobeInputClass}
              value={draft.brand}
              onChange={(e) => patchDraft({ brand: e.target.value })}
              placeholder={t("placeholderBrandOptional")}
              autoComplete="off"
            />
          </WardrobeField>

          <WardrobeField label={t("fieldCategory")} htmlFor="wardrobe-edit-category">
            <WardrobeCategorySelect
              id="wardrobe-edit-category"
              value={draft.category}
              onChange={(category) => patchDraft({ category })}
            />
          </WardrobeField>

          <CabinetShelfFields
            idPrefix="wardrobe-edit"
            draft={draft}
            onChange={patchDraft}
            today={openedDateMax}
          />

          <WardrobeField label={t("fieldNotes")} htmlFor="wardrobe-edit-notes">
            <textarea
              id="wardrobe-edit-notes"
              className={`${wardrobeInputClass} min-h-[5rem] resize-y`}
              rows={3}
              value={draft.notes}
              onChange={(e) => patchDraft({ notes: e.target.value })}
              placeholder={t("placeholderNotes")}
            />
          </WardrobeField>

          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:w-auto"
              onClick={() => onOpenChange(false)}
              disabled={isUpdating}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={isUpdating || !product}>
              {isUpdating ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  {t("saving")}
                </>
              ) : (
                t("saveCta")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
