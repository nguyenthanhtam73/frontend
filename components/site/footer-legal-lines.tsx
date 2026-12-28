"use client";

import { useTranslations } from "next-intl";

import { usePathname } from "@/i18n/navigation";
import { isQuickGuidePath } from "@/lib/guides/types";

/** The quick guides are published without the launch label, so their footer drops it too. */
export function FooterLegalLines({ year }: { year: number }) {
  const t = useTranslations("common.footer");
  const unlabeled = isQuickGuidePath(usePathname());

  return (
    <>
      {unlabeled ? null : <p className="leading-relaxed">{t("betaContact")}</p>}
      <p>{t(unlabeled ? "copyrightPlain" : "copyright", { year })}</p>
    </>
  );
}
