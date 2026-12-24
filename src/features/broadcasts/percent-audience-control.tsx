"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type PercentBoundMode = "below" | "above" | "range";

const RANGE_CHIPS: Array<{ min: number; max: number; label: string }> = [
  { min: 0, max: 5, label: "0–5%" },
  { min: 5, max: 10, label: "5–10%" },
  { min: 10, max: 20, label: "10–20%" },
  { min: 20, max: 40, label: "20–40%" },
  { min: 0, max: 39, label: "At risk" },
  { min: 40, max: 69, label: "Behind" },
  { min: 70, max: 100, label: "On track" },
];

const BELOW_CHIPS = [5, 10, 20, 40, 50, 70];
const ABOVE_CHIPS = [0, 40, 50, 70, 80, 90];

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function isValidPercent(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 100;
}

function PercentField({
  id,
  label,
  value,
  onChange,
  describedBy,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (next: number) => void;
  describedBy?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const display = draft ?? String(value);

  useEffect(() => {
    setDraft(null);
  }, [value]);

  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={1}
          value={display}
          aria-describedby={describedBy}
          className="pr-9 tabular-nums"
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (raw.trim() === "") return;
            const next = Number(raw);
            if (Number.isFinite(next)) onChange(next);
          }}
          onBlur={() => {
            const parsed = draft == null ? value : Number(draft);
            onChange(clampPercent(parsed));
            setDraft(null);
          }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-foreground-muted"
        >
          %
        </span>
      </div>
    </div>
  );
}

function PercentSlider({
  mode,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
}: {
  mode: PercentBoundMode;
  minValue: number;
  maxValue: number;
  onMinChange: (next: number) => void;
  onMaxChange: (next: number) => void;
}) {
  const minThumbId = useId();
  const maxThumbId = useId();
  const safeMin = clampPercent(minValue);
  const safeMax = clampPercent(maxValue);
  const rangeMin = mode === "above" ? safeMin : mode === "range" ? safeMin : 0;
  const rangeMax = mode === "below" ? safeMax : mode === "range" ? safeMax : 100;
  const fillLeft = mode === "above" ? safeMin : mode === "below" ? 0 : Math.min(rangeMin, rangeMax);
  const fillRight =
    mode === "below" ? safeMax : mode === "above" ? 100 : Math.max(rangeMin, rangeMax);
  const minOnTop = mode === "range" && (safeMin >= 92 || safeMin === safeMax);

  return (
    <div className="space-y-2">
      <div className="relative h-11 touch-none">
        <div
          aria-hidden
          className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-border"
        />
        <div
          aria-hidden
          className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-primary-600"
          style={{
            left: `${fillLeft}%`,
            width: `${Math.max(0, fillRight - fillLeft)}%`,
          }}
        />
        {mode !== "below" ? (
          <input
            id={minThumbId}
            className={cn("samu-range", minOnTop ? "z-20" : "z-10")}
            type="range"
            min={0}
            max={100}
            step={1}
            value={safeMin}
            aria-label={mode === "range" ? "Minimum overall percent" : "Overall percent threshold"}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={safeMin}
            aria-valuetext={`${safeMin}%`}
            onChange={(e) => {
              const next = clampPercent(Number(e.target.value));
              if (mode === "range") {
                onMinChange(Math.min(next, safeMax));
                return;
              }
              onMinChange(next);
            }}
          />
        ) : null}
        {mode !== "above" ? (
          <input
            id={maxThumbId}
            className={cn("samu-range", minOnTop ? "z-10" : "z-20")}
            type="range"
            min={0}
            max={100}
            step={1}
            value={safeMax}
            aria-label={mode === "range" ? "Maximum overall percent" : "Overall percent threshold"}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={safeMax}
            aria-valuetext={`${safeMax}%`}
            onChange={(e) => {
              const next = clampPercent(Number(e.target.value));
              if (mode === "range") {
                onMaxChange(Math.max(next, safeMin));
                return;
              }
              onMaxChange(next);
            }}
          />
        ) : null}
      </div>
      <div className="flex items-center justify-between text-[11px] tabular-nums text-foreground-muted">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
    </div>
  );
}

function ChipButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md border px-2.5 py-1.5 text-xs font-medium transition",
        active
          ? "border-primary-600 bg-primary-600/10 text-primary-700"
          : "border-border bg-background text-foreground-secondary hover:border-primary-600/40 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function PercentAudienceControl({
  mode,
  minPercent,
  maxPercent,
  onMinPercentChange,
  onMaxPercentChange,
  monthLabel,
}: {
  mode: PercentBoundMode;
  minPercent: number;
  maxPercent: number;
  onMinPercentChange: (next: number) => void;
  onMaxPercentChange: (next: number) => void;
  monthLabel?: string;
}) {
  const headingId = useId();
  const helpId = useId();
  const rangeInvalid =
    mode === "range" &&
    isValidPercent(minPercent) &&
    isValidPercent(maxPercent) &&
    minPercent > maxPercent;

  const summary = useMemo(() => {
    if (mode === "below") {
      return `Under ${clampPercent(maxPercent)}%`;
    }
    if (mode === "above") {
      return `Above ${clampPercent(minPercent)}%`;
    }
    if (minPercent === maxPercent) return `Exactly ${clampPercent(minPercent)}%`;
    return `${clampPercent(minPercent)}% – ${clampPercent(maxPercent)}%`;
  }, [mode, minPercent, maxPercent]);

  const help =
    mode === "below"
      ? `Includes COAs whose overall %${monthLabel ? ` for ${monthLabel}` : ""} is strictly less than this value.`
      : mode === "above"
        ? `Includes COAs whose overall %${monthLabel ? ` for ${monthLabel}` : ""} is strictly greater than this value.`
        : `Includes COAs whose overall %${monthLabel ? ` for ${monthLabel}` : ""} falls inside this band, including both ends.`;

  return (
    <div className="space-y-4 rounded-[var(--radius-md)] border border-border bg-muted/20 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p id={headingId} className="text-sm font-semibold text-foreground">
            {mode === "range"
              ? "Performance range"
              : mode === "below"
                ? "Below a threshold"
                : "Above a threshold"}
          </p>
          <p id={helpId} className="mt-1 text-xs text-muted-foreground">
            {help}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full border border-primary-600/20 bg-primary-600/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-primary-700">
          {summary}
        </span>
      </div>

      {mode === "range" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <PercentField
            id="broadcast-range-min"
            label="From"
            value={clampPercent(minPercent)}
            describedBy={helpId}
            onChange={onMinPercentChange}
          />
          <PercentField
            id="broadcast-range-max"
            label="To"
            value={clampPercent(maxPercent)}
            describedBy={helpId}
            onChange={onMaxPercentChange}
          />
        </div>
      ) : (
        <PercentField
          id={mode === "below" ? "broadcast-max-percent" : "broadcast-min-percent"}
          label={
            mode === "below"
              ? "Overall performance below (%)"
              : "Overall performance above (%)"
          }
          value={clampPercent(mode === "below" ? maxPercent : minPercent)}
          describedBy={helpId}
          onChange={mode === "below" ? onMaxPercentChange : onMinPercentChange}
        />
      )}

      <PercentSlider
        mode={mode}
        minValue={minPercent}
        maxValue={maxPercent}
        onMinChange={onMinPercentChange}
        onMaxChange={onMaxPercentChange}
      />

      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-foreground-muted">
          Quick picks
        </p>
        <div className="flex flex-wrap gap-1.5">
          {mode === "range"
            ? RANGE_CHIPS.map((chip) => {
                const active = minPercent === chip.min && maxPercent === chip.max;
                return (
                  <ChipButton
                    key={chip.label}
                    active={active}
                    onClick={() => {
                      onMinPercentChange(chip.min);
                      onMaxPercentChange(chip.max);
                    }}
                  >
                    {chip.label}
                    {chip.label === "At risk" ||
                    chip.label === "Behind" ||
                    chip.label === "On track" ? (
                      <span className="ml-1 opacity-70">
                        {chip.min}–{chip.max}
                      </span>
                    ) : null}
                  </ChipButton>
                );
              })
            : (mode === "below" ? BELOW_CHIPS : ABOVE_CHIPS).map((value) => {
                const current = mode === "below" ? maxPercent : minPercent;
                return (
                  <ChipButton
                    key={value}
                    active={current === value}
                    onClick={() =>
                      mode === "below"
                        ? onMaxPercentChange(value)
                        : onMinPercentChange(value)
                    }
                  >
                    {mode === "below" ? `< ${value}%` : `> ${value}%`}
                  </ChipButton>
                );
              })}
        </div>
      </div>

      {rangeInvalid ? (
        <p className="text-xs text-danger" role="alert">
          The lower % must be less than or equal to the upper %.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Drag the slider, type a value, or tap a quick pick. Recipient count
          updates automatically.
        </p>
      )}
    </div>
  );
}
