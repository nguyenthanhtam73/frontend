"use client";

import { AlertCircle, Camera, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { CabinetCompatEntry } from "@/components/cabinet/cabinet-compat-entry";
import { CabinetProductCard } from "@/components/cabinet/cabinet-product-card";
import { CabinetShelfToolbar } from "@/components/cabinet/cabinet-shelf-toolbar";
import { CosmeticIcon } from "@/components/cabinet/cosmetic-icon";
import { ProductInsightCard } from "@/components/cabinet/product-insight-card";
import { WardrobeProductDeleteDialog } from "@/components/cabinet/wardrobe-product-delete-dialog";
import { WardrobeProductEditDialog } from "@/components/cabinet/wardrobe-product-edit-dialog";
import { categoryLabelFor } from "@/components/cabinet/wardrobe-product-fields";
import { useCabinetEmptyIntent } from "@/components/cabinet/use-cabinet-empty-intent";
import { useWardrobe } from "@/components/cabinet/wardrobe-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { buildAuthHrefWithNext } from "@/lib/auth/return-path";
import { WARDROBE_CATEGORY_IDS } from "@/lib/cabinet/categories";
import { vietnamDateKey } from "@/lib/cabinet/local-date";
import { filterShelf, summarizeShelf, type ShelfFilter } from "@/lib/cabinet/usage-guide";
import { usePlanTier } from "@/lib/premium/plan-tier-context";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";

export function WardrobeProductList({ onAddClick }: { onAddClick?: () => void }) {
  const t = useTranslations("cabinet");
  const { hasAuth, products, isLoading, isError, error, refetch, isFetching } = useWardrobe();
  const emptyIntent = useCabinetEmptyIntent();
  const { canWardrobeManage } = usePlanTier();
  const [editProduct, setEditProduct] = useState<WardrobeProductDTO | null>(null);
  const [deleteProduct, setDeleteProduct] = useState<WardrobeProductDTO | null>(null);
  const [shelfFilter, setShelfFilter] = useState<ShelfFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const today = vietnamDateKey();
  const categories = WARDROBE_CATEGORY_IDS.filter((id) => products.some((p) => (p.category || "other") === id));
  // A category can vanish after an edit or delete; fall back instead of showing a stale empty view.
  const category = categories.some((id) => id === categoryFilter) ? categoryFilter : "all";
  const inCategory = category === "all" ? products : products.filter((p) => (p.category || "other") === category);
  const visible = filterShelf(inCategory, shelfFilter, today);

  if (!hasAuth) {
    return (
      <Card className="border-dashed border-primary/25" data-testid="cabinet-empty-guest">
        <CardContent className="space-y-3 p-5 sm:p-6">
          <p className="text-base font-semibold tracking-tight">{t("guestTitle")}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("guestBody")}</p>
          <ButtonLink
            href={buildAuthHrefWithNext("/login", "/cabinet")}
            size="sm"
            className="min-h-11"
            data-testid="cabinet-empty-sign-in"
          >
            {t("signIn")}
          </ButtonLink>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-3 p-5 sm:p-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    const needAuth = error instanceof Error && error.message === "auth";
    return (
      <Card className="border-destructive/30">
        <CardContent className="space-y-3 p-5 sm:p-6">
          <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {needAuth ? t("needAuth") : t("loadError")}
          </p>
          <div className="flex flex-wrap gap-2">
            {needAuth ? (
              <Link href="/login" className={buttonVariants({ size: "sm", className: "min-h-11" })}>
                {t("signIn")}
              </Link>
            ) : (
              <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => void refetch()}>
                {t("retry")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="cab-panel">
        <CardContent className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-extrabold">
              <CosmeticIcon kind="other" className="size-8" />
              {t("listTitle")}
              <span className="text-xs font-medium text-muted-foreground">
                {t("listCount", { n: products.length })}
              </span>
              {isFetching && !isLoading ? (
                <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {categories.length > 1 ? (
                <select
                  className="cab-category-select"
                  aria-label={t("filterAria")}
                  data-testid="cabinet-category-filter"
                  value={category}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">{t("shelf.categoryAll")}</option>
                  {categories.map((id) => (
                    <option key={id} value={id}>
                      {categoryLabelFor(t, id)}
                    </option>
                  ))}
                </select>
              ) : null}
              {products.length > 0 && onAddClick ? (
                <Button type="button" size="sm" className="min-h-11 rounded-full px-4" onClick={onAddClick}>
                  <Plus className="size-4" aria-hidden />
                  {t("shelf.addShort")}
                </Button>
              ) : null}
            </div>
          </div>

          <CabinetCompatEntry products={products} />

          {products.length > 0 ? (
            <CabinetShelfToolbar
              summary={summarizeShelf(products, today)}
              filter={shelfFilter}
              onChange={setShelfFilter}
            />
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">{t("listHint")}</p>
          )}

          {products.length === 0 ? (
            emptyIntent === "checkInFirst" ? (
              <div className="cab-empty" data-testid="cabinet-empty-check-in">
                <div className="mx-auto mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Camera className="size-6" aria-hidden />
                </div>
                <p className="text-base font-semibold tracking-tight">{t("emptyCheckInTitle")}</p>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  {t("emptyCheckInBody")}
                </p>
                <ButtonLink
                  href="/check-in"
                  size="sm"
                  className="mt-4 min-h-11"
                  data-testid="cabinet-empty-check-in-cta"
                >
                  <Camera className="size-4" aria-hidden />
                  {t("emptyCheckInCta")}
                </ButtonLink>
              </div>
            ) : (
              <div className="cab-empty" data-testid="cabinet-empty-add">
                <div className="cab-empty-art">
                  <CosmeticIcon kind="cleanser" />
                  <CosmeticIcon kind="serum" />
                  <CosmeticIcon kind="moisturizer" />
                </div>
                <p className="text-base font-semibold tracking-tight">{t("emptyTitle")}</p>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  <span className="hidden sm:inline">{t("emptyBodyDesktop")}</span>
                  <span className="sm:hidden">{t("emptyBodyMobile")}</span>
                </p>
                {onAddClick && emptyIntent !== "pending" ? (
                  <Button
                    type="button"
                    size="sm"
                    className="mt-4 min-h-11"
                    onClick={onAddClick}
                  >
                    <Plus className="size-4" aria-hidden />
                    {t("emptyCta")}
                  </Button>
                ) : null}
              </div>
            )
          ) : visible.length === 0 ? (
            <div className="cab-empty" data-testid="cabinet-filter-empty">
              <p className="text-sm font-medium">{t(`shelf.filterEmpty.${shelfFilter}`)}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-4 min-h-11"
                onClick={() => {
                  setShelfFilter("all");
                  setCategoryFilter("all");
                }}
              >
                {t("filterClear")}
              </Button>
            </div>
          ) : (
            <ul className="cab-list">
              {visible.map((p) => (
                <CabinetProductCard
                  key={p.id}
                  product={p}
                  today={today}
                  onSetShelfLife={canWardrobeManage ? () => setEditProduct(p) : undefined}
                  insight={<ProductInsightCard product={p} />}
                  actions={
                    canWardrobeManage ? (
                      <>
                        <button
                          type="button"
                          className="cab-action"
                          onClick={() => setEditProduct(p)}
                          aria-label={t("editAria", { name: p.name })}
                        >
                          <Pencil aria-hidden />
                          {t("editCta")}
                        </button>
                        <button
                          type="button"
                          className="cab-action"
                          data-tone="danger"
                          onClick={() => setDeleteProduct(p)}
                          aria-label={t("deleteAria", { name: p.name })}
                        >
                          <Trash2 aria-hidden />
                          {t("deleteCta")}
                        </button>
                      </>
                    ) : null
                  }
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <WardrobeProductEditDialog
        product={editProduct}
        open={!!editProduct}
        onOpenChange={(open) => {
          if (!open) setEditProduct(null);
        }}
      />
      <WardrobeProductDeleteDialog
        product={deleteProduct}
        open={!!deleteProduct}
        onOpenChange={(open) => {
          if (!open) setDeleteProduct(null);
        }}
      />
    </>
  );
}
