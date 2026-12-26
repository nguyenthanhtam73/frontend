"use client";

import { useTranslations } from "next-intl";
import { Settings2 } from "lucide-react";

import { CabinetAffiliateSuggestions } from "@/components/affiliate/affiliate-suggestions";
import { CabinetStarterPack } from "@/components/cabinet/cabinet-starter-pack";
import { CosmeticIcon } from "@/components/cabinet/cosmetic-icon";
import { WardrobeProductForm } from "@/components/cabinet/wardrobe-product-form";
import { WardrobeProductList } from "@/components/cabinet/wardrobe-product-list";
import { WardrobeProvider } from "@/components/cabinet/wardrobe-provider";
import { Link } from "@/i18n/navigation";

export function SkincareCabinetOverview() {
  const t = useTranslations("cabinet");

  return (
    <div className="cab-theme space-y-6 sm:space-y-8">
      <div className="cab-hero">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{t("sectionLabel")}</p>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{t("title")}</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{t("sub")}</p>
          <Link
            href="/settings"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-4"
          >
            <Settings2 className="size-4" aria-hidden />
            {t("settingsLink")}
          </Link>
        </div>
        <div className="cab-hero-art">
          <CosmeticIcon kind="cleanser" />
          <CosmeticIcon kind="serum" />
          <CosmeticIcon kind="moisturizer" />
          <CosmeticIcon kind="spf" />
        </div>
      </div>

      <WardrobeProvider>
        <div className="grid gap-6 lg:grid-cols-2 lg:[&:not(:has(#wardrobe-add-form))]:grid-cols-1">
          <WardrobeProductList
            onAddClick={() => {
              document.getElementById("wardrobe-add-form")?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }}
          />
          <WardrobeProductForm formId="wardrobe-add-form" />
        </div>

        <CabinetAffiliateSuggestions />

        <CabinetStarterPack />
      </WardrobeProvider>
    </div>
  );
}
