"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  Ban,
  Lightbulb,
  ListChecks,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
} from "lucide-react";

import {
  AffiliateSuggestionSection,
  SEVERE_AFFILIATE_INPUT,
  checkSignals,
  useAffiliateMatchInput,
} from "@/components/affiliate/affiliate-suggestions";
import { AnalysisMaintenanceNote } from "@/components/check-in/analysis-maintenance-note";
import { CabinetFirstCare } from "@/components/check-in/cabinet-first-care";
import { CheckInBeforeAfterShare } from "@/components/check-in/check-in-before-after-share";
import { CoachPhotoEvidenceBanner } from "@/components/check-in/coach-photo-evidence-banner";
import { RoutineBridge } from "@/components/check-in/routine-bridge";
import { splitRoutineHints } from "@/components/check-in/routine-hint-parser";
import { ProductSuggestionsCard } from "@/components/coach/product-suggestions-card";
import { ProductGuidanceSection } from "@/components/onboarding/product-guidance-card";
import { AiDisclaimer } from "@/components/ui/ai-disclaimer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FeedbackButtons } from "@/components/ui/feedback-buttons";
import { getAccessToken } from "@/lib/auth-token";
import { useAuthStore } from "@/lib/stores/auth-store";
import { matchAffiliateSuggestions } from "@/lib/affiliate/match";
import { isCurrentCheckSevere } from "@/lib/affiliate/signals";
import {
  cabinetCoveredRoles,
  isAffiliateRoleCovered,
  matchCabinetToCare,
} from "@/lib/check-in/cabinet-care";
import {
  clarifyBox,
  scoreNoteText,
  coachZoneDisplayLabelMap,
  visibleZoneNotes,
  type CoachSeverityLabelKey,
  type VisibleZoneNote,
} from "@/lib/check-in/coach-detail-view";
import { showsAnalysisMaintenance } from "@/lib/check-in/analysis-maintenance";
import {
  isUncertainPhotoEvidence,
  resolveCoachPhotoEvidence,
} from "@/lib/check-in/coach-evidence";
import { toPublicCopy } from "@/lib/check-in/public-copy";
import { softGaugeFeelKey } from "@/lib/check-in/soft-gauge-feel";
import { useWardrobeQuery } from "@/lib/hooks/use-wardrobe";
import type {
  CoachCareSuggestionDTO,
  CreateSkinCheckResponseDTO,
} from "@/lib/types/skin-check";

/** The model name and advice version are for admins only. */
export function coachVersionLineVisible(
  isAdmin: boolean,
  analysis: { model_version?: string | null; prompt_version?: number | null },
): boolean {
  if (!isAdmin) return false;
  return Boolean(analysis.model_version) || (analysis.prompt_version != null && analysis.prompt_version > 0);
}

/** Coach prose with leaked gauges and field names removed. */
function showCoach(text: string | null | undefined): string {
  if (!text) return "";
  return toPublicCopy(text).trim();
}

function showCoachList(lines: string[] | undefined): string[] {
  if (!lines?.length) return [];
  return lines.map((line) => showCoach(line)).filter(Boolean);
}

/** Strip "Sáng:" / "PM:" style prefixes when the card header already shows AM/PM. */
function stripRoutinePrefix(line: string): string {
  const t = line.trim();
  const stripped = t.replace(
    /^(?:sáng|sang|am|morning|tối|toi|pm|evening)\s*:\s*/i,
    "",
  ).trim();
  return stripped || t;
}

/**
 * Renders settled AI coach feedback. Polling / loading states are handled
 * upstream by `useCheckInFeedback` + `AiFeedbackLoading`.
 */
export function DailyCoachFeedback({
  payload,
  onRetry,
}: {
  payload: CreateSkinCheckResponseDTO;
  /** Clears the result view so the user can submit a new check-in. */
  onRetry?: () => void;
}) {
  const t = useTranslations("checkIn.coach");
  const isAdmin = useAuthStore((s) => s.user?.is_admin === true);
  const wardrobe = useWardrobeQuery();
  const affiliate = useAffiliateMatchInput({
    check: payload.analysis?.coach ? checkSignals(payload) : null,
  });

  const a = payload.analysis;
  const c = a.coach;
  const showCoachMeta = coachVersionLineVisible(isAdmin, a);

  if (
    showsAnalysisMaintenance({
      analysisPending: payload.analysis_pending,
      status: a.status,
    })
  ) {
    return <AnalysisMaintenanceNote />;
  }

  // Defensive fallback: backend reported `completed` but no coach payload (rare —
  // typically a parser glitch or a moderation block that didn't set status=failed).
  if (!c) {
    return (
      <Card className="border-amber-500/30 bg-amber-500/5">
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2 font-medium text-amber-900 dark:text-amber-200" role="alert">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            {t("failedTitle")}
          </div>
          <p className="text-sm text-muted-foreground">{t("failedUnknown")}</p>
          {onRetry ? (
            <Button type="button" variant="outline" size="sm" className="gap-2" onClick={onRetry}>
              <RefreshCw className="size-4" aria-hidden />
              {t("retry")}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  const summary = showCoach(c.situation_summary);
  const alignment = showCoach(c.concern_alignment);
  const split = splitRoutineHints(c.routine_hints);
  const avoidLines = showCoachList(c.avoid_or_patch);
  const safetyLines = showCoachList(c.safety_reminders);
  const disclaimer = showCoach(c.medical_disclaimer);
  const g = c.skin_score_gauges;
  const scoreNotes = c.skin_score_notes;
  const zoneNotes = visibleZoneNotes(
    c.zone_notes,
    coachZoneDisplayLabelMap((key) => t(key)),
    { cheekSideKnown: c.cheek_side_known },
  );
  const hasGauges =
    !!g &&
    (g.hydration != null ||
      g.clarity != null ||
      g.barrier != null ||
      g.overall != null);
  const care = groupCareSuggestions(c.care_suggestions);
  const hasCare = care.morning.length + care.evening.length + care.today.length > 0;
  // Prefer care_suggestions block; keep legacy tips only when checklist is empty.
  const showLegacyTips =
    !hasCare && !!c.improvements && c.improvements.length > 0;
  const evidence = resolveCoachPhotoEvidence({
    imageUrls: payload.image_urls,
    photoEvidence: c.photo_evidence,
    photoLimited: c.photo_limited,
  });
  const followUp = clarifyBox({
    photoKind: evidence.kind,
    clarify_questions: c.clarify_questions,
    confidence: c.confidence,
  });
  const uncertain = isUncertainPhotoEvidence(evidence.kind);
  const cabinetMatches = matchCabinetToCare({
    products: wardrobe.products,
    careSteps: c.care_suggestions,
    guidance: c.product_guidance,
  });
  const coveredRoles = cabinetCoveredRoles(wardrobe.products);
  const guidanceForBuy =
    c.product_guidance?.filter((item) => {
      const isBuy = Boolean(item.affiliate_product_id && item.affiliate_link?.trim());
      return !isBuy || !isAffiliateRoleCovered(item, coveredRoles);
    }) ?? [];
  const suggestionsForBuy =
    c.product_suggestions?.filter(
      (item) => !isAffiliateRoleCovered({ step: item.step, name_or_category: item.product_name }, coveredRoles),
    ) ?? [];
  const severeCase = isCurrentCheckSevere({ coach: c, symptoms: payload.check.symptoms });
  const affiliatePicks =
    !severeCase && affiliate.input && !affiliate.input.severe
      ? matchAffiliateSuggestions(affiliate.input)
      : [];
  const showAffiliateBlock = severeCase || affiliate.input?.severe === true || affiliatePicks.length > 0;

  return (
    <div
      className="space-y-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500"
      data-coach-feedback
    >
      <CheckInBeforeAfterShare payload={payload} />

      {evidence.kind !== "ok" ? (
        <CoachPhotoEvidenceBanner kind={evidence.kind} chips={evidence.chips} />
      ) : null}

      {summary ? (
        <Card>
          <CardContent className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("todaySummary")}
            </p>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {summary}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {alignment ? (
        <Card className="border-blue-500/15 bg-blue-500/[0.03]">
          <CardContent className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-900/80 dark:text-blue-200/90">
              {t("alignment")}
            </p>
            <p className="text-sm leading-relaxed text-foreground/90">
              {alignment}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {hasGauges ? (
        <Card className={uncertain ? "border-amber-500/20 bg-amber-500/[0.03]" : "border-muted"}>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("softGauges")}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("softGaugesHint")}
              </p>
            </div>
            <div className="space-y-2.5">
              {g!.overall != null ? (
                <ScoreBar
                  label={t("gaugeOverall")}
                  value={g!.overall}
                  feelLabel={t(softGaugeFeelKey(g!.overall))}
                  note={scoreNoteText(scoreNotes, "overall")}
                  scoreKey="overall"
                  emphasis
                />
              ) : null}
              {g!.hydration != null ? (
                <ScoreBar
                  label={t("gaugeHydration")}
                  value={g!.hydration}
                  feelLabel={t(softGaugeFeelKey(g!.hydration))}
                  note={scoreNoteText(scoreNotes, "hydration")}
                  scoreKey="hydration"
                />
              ) : null}
              {g!.clarity != null ? (
                <ScoreBar
                  label={t("gaugeClarity")}
                  value={g!.clarity}
                  feelLabel={t(softGaugeFeelKey(g!.clarity))}
                  note={scoreNoteText(scoreNotes, "clarity")}
                  scoreKey="clarity"
                />
              ) : null}
              {g!.barrier != null ? (
                <ScoreBar
                  label={t("gaugeBarrier")}
                  value={g!.barrier}
                  feelLabel={t(softGaugeFeelKey(g!.barrier))}
                  note={scoreNoteText(scoreNotes, "barrier")}
                  scoreKey="barrier"
                />
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {zoneNotes.length > 0 ? <ZoneNotesCard notes={zoneNotes} /> : null}

      {followUp ? (
        <div
          className="rounded-xl border border-primary/15 bg-primary/[0.04] px-3.5 py-3"
          data-testid="coach-clarify"
          data-clarify={followUp.kind}
        >
          <p className="text-sm font-medium leading-snug">
            {followUp.kind === "retake" ? t("clarifyRetakeTitle") : t("clarifyQuestionsTitle")}
          </p>
          {followUp.items.length > 0 ? (
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm leading-relaxed text-foreground/90">
              {followUp.items.map((line, i) => (
                <li key={`clarify-${i}`} className="min-w-0 break-words">
                  {line}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {hasCare ? (
        <Card
          className="border-primary/20 bg-gradient-to-b from-primary/[0.06] to-transparent"
          data-care-suggestions
        >
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ListChecks className="size-4 text-primary" aria-hidden />
                {t("careSuggestions")}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("careSuggestionsHint")}
              </p>
            </div>
            <CareSlotBlock
              title={t("careSlotMorning")}
              icon={<Sun className="size-4 text-amber-500" aria-hidden />}
              items={care.morning}
              whyLabel={t("careWhy")}
              safetyLabel={t("careSafety")}
            />
            <CareSlotBlock
              title={t("careSlotEvening")}
              icon={<Moon className="size-4 text-indigo-500" aria-hidden />}
              items={care.evening}
              whyLabel={t("careWhy")}
              safetyLabel={t("careSafety")}
            />
            <CareSlotBlock
              title={t("careSlotToday")}
              icon={<ListChecks className="size-4 text-primary" aria-hidden />}
              items={care.today}
              whyLabel={t("careWhy")}
              safetyLabel={t("careSafety")}
            />
          </CardContent>
        </Card>
      ) : null}

      {(split.morning.length > 0 ||
        split.evening.length > 0 ||
        split.other.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {split.morning.length > 0 ? (
            <Card className="border-amber-500/25 bg-gradient-to-b from-amber-500/5 to-transparent">
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Sun className="size-4 text-amber-500" aria-hidden />
                  {t("routineAm")}
                </div>
                <ul className="list-inside list-decimal space-y-1.5 text-sm">
                  {split.morning.map((line, i) => (
                    <li key={`am-${i}`}>{stripRoutinePrefix(line)}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
          {split.evening.length > 0 ? (
            <Card className="border-indigo-500/25 bg-gradient-to-b from-indigo-500/5 to-transparent">
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Moon className="size-4 text-indigo-500" aria-hidden />
                  {t("routinePm")}
                </div>
                <ul className="list-inside list-decimal space-y-1.5 text-sm">
                  {split.evening.map((line, i) => (
                    <li key={`pm-${i}`}>{stripRoutinePrefix(line)}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}

      <RoutineBridge
        suggestedMorning={split.morning}
        suggestedEvening={split.evening}
        hasAuth={!!getAccessToken()}
      />

      {split.other.length > 0 ? (
        <Card>
          <CardContent className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("routineAdjust")}
            </p>
            <ul className="list-inside list-disc space-y-1.5 text-sm">
              {split.other.map((line, i) => (
                <li key={`o-${i}`}>{stripRoutinePrefix(line)}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {showLegacyTips ? (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Lightbulb className="size-4 text-amber-600" aria-hidden />
              {t("careSuggestions")}
            </div>
            <ul className="space-y-3">
              {c.improvements!.map((im, idx) => {
                const tip = showCoach(im.tip);
                const why = showCoach(im.why);
                if (!tip && !why) return null;
                return (
                <li
                  key={`tip-${idx}-${tip.slice(0, 24)}`}
                  className="rounded-xl border bg-muted p-3 text-sm transition-colors hover:bg-muted"
                >
                  {tip ? <p className="font-medium leading-snug">{tip}</p> : null}
                  {why ? (
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      <span className="font-semibold uppercase tracking-wider text-foreground/80">
                        {t("why")}
                      </span>{" "}
                      {why}
                    </p>
                  ) : null}
                </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {cabinetMatches.length > 0 ? <CabinetFirstCare items={cabinetMatches} /> : null}

      {showAffiliateBlock ? (
        <AffiliateSuggestionSection
          input={
            severeCase || affiliate.input?.severe
              ? SEVERE_AFFILIATE_INPUT
              : affiliate.input!
          }
        />
      ) : null}

      {!showAffiliateBlock && !affiliate.pending && guidanceForBuy.length > 0 ? (
        <ProductGuidanceSection
          items={guidanceForBuy}
          contextId={a.id}
          source="daily_feedback"
          variant="coach"
          maxBenefits={2}
        />
      ) : !showAffiliateBlock && !affiliate.pending ? (
        <ProductSuggestionsCard
          suggestions={suggestionsForBuy}
          source="daily_feedback"
          contextId={a.id}
        />
      ) : null}

      {avoidLines.length > 0 ? (
        <Card className="border-orange-500/20">
          <CardContent className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-orange-800 dark:text-orange-200">
              <Ban className="size-4 shrink-0" aria-hidden />
              {t("avoid")}
            </div>
            <ul className="list-inside list-disc space-y-1 text-sm">
              {avoidLines.map((line, i) => (
                <li key={`b-${i}`}>{line}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {safetyLines.length > 0 || disclaimer ? (
        <Card className="border-emerald-500/20 bg-emerald-500/5">
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              <ShieldCheck className="size-4 shrink-0" aria-hidden />
              {t("safety")}
            </div>
            {safetyLines.length > 0 ? (
              <ul className="list-inside list-disc space-y-1 text-sm">
                {safetyLines.map((line, i) => (
                  <li key={`s-${i}`}>{line}</li>
                ))}
              </ul>
            ) : null}
            {disclaimer ? (
              <p className="rounded-md bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                {disclaimer}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {showCoachMeta && (a.model_version || (a.prompt_version != null && a.prompt_version > 0)) ? (
        <p className="text-center text-[10px] text-muted-foreground" data-testid="coach-model-line">
          {a.model_version ? t("modelLine", { model: a.model_version }) : null}
          {a.model_version && a.prompt_version != null && a.prompt_version > 0 ? " · " : null}
          {a.prompt_version != null && a.prompt_version > 0
            ? t("coachPromptVersion", { v: a.prompt_version })
            : null}
        </p>
      ) : null}

      {/* Reference-only reminder near AI output (in addition to any backend
          medical_disclaimer above, which may be absent). */}
      <AiDisclaimer />

      <FeedbackButtons
        targetType="skin_analysis"
        targetId={a.id}
      />
    </div>
  );
}

function groupCareSuggestions(items: CoachCareSuggestionDTO[] | undefined) {
  const morning: CoachCareSuggestionDTO[] = [];
  const evening: CoachCareSuggestionDTO[] = [];
  const today: CoachCareSuggestionDTO[] = [];
  for (const raw of items ?? []) {
    const step = showCoach(raw.step);
    if (!step) continue;
    const item: CoachCareSuggestionDTO = {
      slot: raw.slot,
      step,
      why: showCoach(raw.why) || undefined,
      safety_note: showCoach(raw.safety_note) || undefined,
    };
    const slot = (raw.slot || "today").toLowerCase();
    if (slot === "morning" || slot === "am") morning.push(item);
    else if (slot === "evening" || slot === "pm") evening.push(item);
    else today.push(item);
  }
  return { morning, evening, today };
}

function CareSlotBlock({
  title,
  icon,
  items,
  whyLabel,
  safetyLabel,
}: {
  title: string;
  icon: ReactNode;
  items: CoachCareSuggestionDTO[];
  whyLabel: string;
  safetyLabel: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {icon}
        {title}
      </div>
      <ul className="space-y-2.5">
        {items.map((item, i) => (
          <li
            key={`${item.slot}-${item.step.slice(0, 20)}-${i}`}
            className="rounded-xl border border-border/70 bg-background/70 p-3 text-sm"
          >
            <p className="font-medium leading-snug">{item.step}</p>
            {item.why ? (
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                <span className="font-semibold text-foreground/80">{whyLabel}</span>{" "}
                {item.why}
              </p>
            ) : null}
            {item.safety_note ? (
              <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/90">
                <span className="font-semibold">{safetyLabel}</span> {item.safety_note}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

const SEVERITY_DOT: Record<CoachSeverityLabelKey, string> = {
  severityMild: "bg-muted-foreground/40",
  severityModerate: "bg-primary/50",
  severityPronounced: "bg-foreground/45",
};

function ZoneNotesCard({ notes }: { notes: VisibleZoneNote[] }) {
  const t = useTranslations("checkIn.coach");
  return (
    <Card data-testid="coach-zone-notes">
      <CardContent className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t("zoneNotesTitle")}
        </p>
        <ul className="divide-y divide-border/60">
          {notes.map((item, i) => {
            const label = item.labelKey ? t(item.labelKey) : "";
            const severity = item.severityKey ? t(item.severityKey) : "";
            return (
              <li key={`${item.zone || "zone"}-${i}`} className="min-w-0 py-2 first:pt-0 last:pb-0">
                {label || severity ? (
                  <div className="mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {label ? (
                      <span className="text-xs font-medium text-foreground/85">{label}</span>
                    ) : null}
                    {item.severityKey && severity ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <span
                          className={`size-1.5 shrink-0 rounded-full ${SEVERITY_DOT[item.severityKey]}`}
                          aria-hidden
                        />
                        {severity}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <p className="text-sm leading-snug break-words">{item.note}</p>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Soft 0-1 bar framed as today's feel — qualitative label, not an exam %. */
function ScoreBar({
  label,
  value,
  feelLabel,
  note,
  scoreKey,
  emphasis,
}: {
  label: string;
  value: number;
  feelLabel: string;
  note?: string;
  scoreKey?: string;
  emphasis?: boolean;
}) {
  const clamped = Math.min(1, Math.max(0, value));
  const pct = Math.round(clamped * 100);
  const color =
    clamped < 0.4
      ? "bg-amber-500/80"
      : clamped < 0.7
        ? "bg-primary/70"
        : "bg-emerald-500/80";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span className={emphasis ? "font-medium text-foreground" : undefined}>
          {label}
        </span>
        <span>{feelLabel}</span>
      </div>
      <div
        className={`${emphasis ? "h-2.5" : "h-2"} overflow-hidden rounded-full bg-muted`}
        role="presentation"
        aria-hidden
      >
        <div
          className={`${color} h-full rounded-full transition-[width] duration-700 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {note ? (
        <p
          className="text-xs leading-snug break-words text-muted-foreground"
          data-testid="coach-score-note"
          data-score={scoreKey}
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}
