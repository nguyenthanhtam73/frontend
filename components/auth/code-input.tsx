"use client";

import { forwardRef, useState } from "react";

import { extractCode } from "@/lib/auth/email-codes";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  length: number;
  label: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
};

/**
 * One real input drawn as boxes, so autofill, paste, and the numeric keyboard
 * behave as they do in any field, including in-app browsers.
 */
export const CodeInput = forwardRef<HTMLInputElement, Props>(function CodeInput(
  { value, length, label, onChange, disabled, invalid, describedBy },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  return (
    <div className={cn("relative", disabled && "opacity-60")}>
      <div
        aria-hidden
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
      >
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cn(
              "flex h-14 items-center justify-center rounded-xl border-2 bg-background text-2xl font-semibold tabular-nums transition-colors",
              invalid ? "border-destructive/70" : value[i] ? "border-primary/50" : "border-border",
              focused && !invalid && i === active && "border-primary ring-3 ring-ring/40",
            )}
          >
            {value[i] ??
              (focused && i === active ? (
                <span className="h-6 w-0.5 animate-pulse rounded-full bg-primary" />
              ) : null)}
          </span>
        ))}
      </div>
      {/* No maxLength: it would cut a pasted "048 213" before it is cleaned. */}
      <input
        ref={ref}
        data-testid="auth-code-input"
        type="text"
        name="one-time-code"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-label={label}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSelect={(e) => {
          // Typing always appends. A real selection (select all, paste) is left alone.
          const input = e.currentTarget;
          const end = input.value.length;
          if (input.selectionStart === input.selectionEnd && input.selectionStart !== end) {
            input.setSelectionRange(end, end);
          }
        }}
        onPaste={(e) => {
          const pasted = extractCode(e.clipboardData?.getData("text") ?? "", length);
          if (!pasted) return;
          e.preventDefault();
          onChange(pasted);
        }}
        onChange={(e) => onChange(extractCode(e.target.value, length))}
        className="absolute inset-0 h-full w-full cursor-text appearance-none border-0 bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent [&:-webkit-autofill]:[transition:background-color_86400s,color_86400s] [&:-webkit-autofill]:[-webkit-text-fill-color:transparent]"
      />
    </div>
  );
});
