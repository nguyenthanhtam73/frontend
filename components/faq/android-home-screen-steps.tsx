"use client";

import { useTranslations } from "next-intl";

/** Generic drawn steps for Chrome «add to home screen» — not copied from Google UI. */
export function AndroidHomeScreenSteps() {
  const t = useTranslations("hoiDap");
  const steps = [1, 2, 3, 4] as const;
  return (
    <ol className="space-y-4">
      {steps.map((n) => (
        <li key={n} className="flex gap-3">
          <span
            aria-hidden
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
          >
            {n}
          </span>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm leading-relaxed text-foreground">{t(`android.step${n}`)}</p>
            <StepArt step={n} menuLabel={t("android.menuIllustrationLabel")} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Step3Label({ label }: { label: string }) {
  const words = label.split(/\s+/);
  const splitAt = Math.ceil(words.length / 2);
  const line1 = words.slice(0, splitAt).join(" ");
  const line2 = words.slice(splitAt).join(" ");
  return (
    <text x="100" y="48" textAnchor="middle" className="fill-primary text-[11px] font-semibold">
      <tspan x="100" dy="0">
        {line1}
      </tspan>
      {line2 ? (
        <tspan x="100" dy="13">
          {line2}
        </tspan>
      ) : null}
    </text>
  );
}

function StepArt({ step, menuLabel }: { step: 1 | 2 | 3 | 4; menuLabel: string }) {
  return (
    <svg
      viewBox="0 0 200 120"
      role="img"
      aria-hidden
      className="h-auto w-full max-w-xs rounded-xl border border-border/70 bg-muted/30"
    >
      <rect width="200" height="120" rx="12" fill="currentColor" className="text-muted/20" />
      <rect x="60" y="8" width="80" height="10" rx="5" className="fill-muted-foreground/25" />
      {step === 1 ? (
        <>
          <rect x="24" y="32" width="152" height="72" rx="8" className="fill-background stroke-border" strokeWidth="2" />
          <text x="100" y="72" textAnchor="middle" className="fill-primary text-[11px] font-semibold">
            dadiary.vn
          </text>
        </>
      ) : null}
      {step === 2 ? (
        <>
          <circle cx="172" cy="24" r="10" className="fill-primary/20 stroke-primary" strokeWidth="2" />
          <text x="172" y="28" textAnchor="middle" className="fill-primary text-[14px] font-bold">
            ⋮
          </text>
          <path d="M172 34 L172 52" className="stroke-primary" strokeWidth="2" strokeDasharray="3 2" />
        </>
      ) : null}
      {step === 3 ? (
        <rect x="16" y="32" width="168" height="36" rx="8" className="fill-primary/15 stroke-primary" strokeWidth="2" />
      ) : null}
      {step === 3 ? (
        <Step3Label label={menuLabel} />
      ) : null}
      {step === 4 ? (
        <>
          <rect x="32" y="70" width="28" height="28" rx="6" className="fill-primary/30 stroke-primary" strokeWidth="2" />
          <rect x="72" y="70" width="28" height="28" rx="6" className="fill-muted stroke-border" strokeWidth="1" />
          <rect x="112" y="70" width="28" height="28" rx="6" className="fill-muted stroke-border" strokeWidth="1" />
          <text x="46" y="88" textAnchor="middle" className="fill-primary text-[8px] font-bold">
            D
          </text>
        </>
      ) : null}
    </svg>
  );
}