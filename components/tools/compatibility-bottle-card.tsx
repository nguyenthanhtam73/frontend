"use client";

import { Camera, Loader2, X } from "lucide-react";

import { AI_TEXT_MAX } from "@/lib/tools/compatibility/ai";
import type { CompatibilityAiCopy } from "@/lib/tools/compatibility/ai-copy";
import { BOTTLE_PHOTO_ACCEPT, type BottlePhotoError } from "@/lib/tools/compatibility/bottle-photo";
import { cn } from "@/lib/utils";

export type Bottle = {
  text: string;
  image: File | null;
  previewUrl: string | null;
  compressing: boolean;
  photoError: BottlePhotoError | null;
};

export const EMPTY_BOTTLE: Bottle = {
  text: "",
  image: null,
  previewUrl: null,
  compressing: false,
  photoError: null,
};

type Props = {
  number: 1 | 2;
  bottle: Bottle;
  copy: CompatibilityAiCopy;
  /** Preview for signed-out readers, and the frozen state while a check runs. */
  disabled?: boolean;
  onText?: (text: string) => void;
  onPhoto?: (file: File) => void;
  onRemovePhoto?: () => void;
};

export function CompatibilityBottleCard({
  number,
  bottle,
  copy,
  disabled,
  onText,
  onPhoto,
  onRemovePhoto,
}: Props) {
  const inputId = `bottle-${number}-text`;

  return (
    <fieldset
      data-testid={`bottle-${number}`}
      disabled={disabled}
      className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-border/70 bg-card p-2.5 disabled:opacity-70"
    >
      <legend className="sr-only">{copy.bottle(number)}</legend>
      <div className="flex items-baseline justify-between gap-2">
        <p aria-hidden className="text-sm font-semibold">
          {copy.bottle(number)}
        </p>
        <span className="text-[11px] tabular-nums text-muted-foreground" data-testid={`bottle-${number}-count`}>
          {[...bottle.text].length}/{AI_TEXT_MAX}
        </span>
      </div>

      <label htmlFor={inputId} className="sr-only">
        {copy.inputLabel(number)}
      </label>
      <input
        type="text"
        id={inputId}
        data-testid={inputId}
        maxLength={AI_TEXT_MAX}
        value={bottle.text}
        readOnly={!onText}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(event) => onText?.(event.target.value)}
        onKeyDown={(event) => {
          // Enter would submit the form and spend a check; it only closes the keyboard.
          if (event.key !== "Enter") return;
          event.preventDefault();
          event.currentTarget.blur();
        }}
        placeholder={copy.inputPlaceholder}
        className="h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-base outline-none ring-ring/40 placeholder:text-muted-foreground focus:ring-2 sm:text-sm"
      />

      {bottle.previewUrl ? (
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- local object URL, nothing to optimize */}
          <img
            src={bottle.previewUrl}
            alt={copy.photoAlt(number)}
            data-testid={`bottle-${number}-preview`}
            className="size-11 shrink-0 rounded-lg border border-border/70 object-cover"
          />
          <PhotoPicker
            number={number}
            label={copy.changePhoto}
            disabled={disabled}
            onPhoto={onPhoto}
            className="min-h-11 flex-1"
          />
          <button
            type="button"
            data-testid={`bottle-${number}-remove`}
            aria-label={copy.removePhoto(number)}
            onClick={onRemovePhoto}
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <PhotoPicker
          number={number}
          label={bottle.compressing ? copy.compressing : copy.addPhoto}
          busy={bottle.compressing}
          disabled={disabled}
          onPhoto={onPhoto}
          className="min-h-11"
        />
      )}

      {bottle.photoError ? (
        <p role="alert" className="text-xs text-destructive">
          {copy.photoErrors[bottle.photoError]}
        </p>
      ) : null}
    </fieldset>
  );
}

function PhotoPicker({
  number,
  label,
  busy,
  disabled,
  className,
  onPhoto,
}: {
  number: 1 | 2;
  label: string;
  busy?: boolean;
  disabled?: boolean;
  className?: string;
  onPhoto?: (file: File) => void;
}) {
  const Icon = busy ? Loader2 : Camera;
  return (
    <label
      className={cn(
        "flex items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/[0.05] px-3 text-sm font-medium text-primary focus-within:ring-3 focus-within:ring-ring/60",
        disabled ? "cursor-default" : "cursor-pointer hover:bg-primary/10",
        className,
      )}
    >
      <Icon className={cn("size-4 shrink-0", busy && "animate-spin")} aria-hidden />
      <span>{label}</span>
      <input
        type="file"
        data-testid={`bottle-${number}-file`}
        accept={BOTTLE_PHOTO_ACCEPT}
        disabled={disabled || !onPhoto}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Picking the same file again must still fire.
          event.target.value = "";
          if (file) onPhoto?.(file);
        }}
      />
    </label>
  );
}
