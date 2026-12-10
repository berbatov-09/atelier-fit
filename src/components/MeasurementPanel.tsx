"use client";

import { useState } from "react";
import {
  playCompartmentToggle,
  playMeasureTick,
  playSwitchClick,
} from "@/lib/sound";
import type {
  Category,
  DisplayUnit,
  FitPreference,
  Gender,
  MetricKey,
  UserMeasurementsCm,
} from "@/lib/types";
import { cmToInches, inchesToCm, toDisplayValue } from "@/lib/units";

interface MeasurementPanelProps {
  gender: Gender;
  category: Category;
  fitPreference: FitPreference;
  unit: DisplayUnit;
  measurementsCm: UserMeasurementsCm;
  hasHydrated: boolean;
  onGenderChange: (gender: Gender) => void;
  onCategoryChange: (category: Category) => void;
  onFitPreferenceChange: (fit: FitPreference) => void;
  onUnitChange: (unit: DisplayUnit) => void;
  onMeasurementChange: (metric: MetricKey, valueCm: number | undefined) => void;
  onActiveMetricChange: (metric: MetricKey | null) => void;
  onResetDefaults: () => void;
}

interface FieldMeta {
  key: MetricKey;
  label: string;
  hint: string;
  placeholderCm: string;
  placeholderIn: string;
}

const MEASUREMENT_FIELDS: FieldMeta[] = [
  {
    key: "height",
    label: "Height",
    hint: "Standing barefoot",
    placeholderCm: "178",
    placeholderIn: "70.1",
  },
  {
    key: "chest",
    label: "Chest",
    hint: "Fullest circumference",
    placeholderCm: "98",
    placeholderIn: "38.6",
  },
  {
    key: "waist",
    label: "Waist",
    hint: "Natural waistline",
    placeholderCm: "83",
    placeholderIn: "32.7",
  },
  {
    key: "hips",
    label: "Hips",
    hint: "Fullest seat",
    placeholderCm: "98",
    placeholderIn: "38.6",
  },
  {
    key: "inseam",
    label: "Inseam",
    hint: "Inner leg to ankle",
    placeholderCm: "80",
    placeholderIn: "31.5",
  },
];

const FIT_OPTIONS: { value: FitPreference; label: string; offset: string }[] = [
  { value: "slim", label: "Slim", offset: "-1.5 cm" },
  { value: "regular", label: "Regular", offset: "0 cm" },
  { value: "relaxed", label: "Relaxed", offset: "+2.5 cm" },
];

export function MeasurementPanel({
  gender,
  category,
  fitPreference,
  unit,
  measurementsCm,
  hasHydrated,
  onGenderChange,
  onCategoryChange,
  onFitPreferenceChange,
  onUnitChange,
  onMeasurementChange,
  onActiveMetricChange,
  onResetDefaults,
}: MeasurementPanelProps) {
  const [drafts, setDrafts] = useState<Partial<Record<MetricKey, string>>>({});
  const [guideOpen, setGuideOpen] = useState(false);

  const isPrimaryMetric = (metric: MetricKey): boolean => {
    if (category === "tops") return metric === "chest";
    return metric === "waist" || metric === "inseam";
  };

  const handleInputChange = (metric: MetricKey, raw: string) => {
    setDrafts((prev) => ({ ...prev, [metric]: raw }));

    if (raw.trim() === "") {
      onMeasurementChange(metric, undefined);
      return;
    }

    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return;

    playMeasureTick();
    const cmValue =
      unit === "in" ? inchesToCm(parsed) : Math.round(parsed * 10) / 10;
    onMeasurementChange(metric, cmValue);
  };

  const handleInputBlur = (metric: MetricKey) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[metric];
      return next;
    });
    onActiveMetricChange(null);
  };

  const handleUnitToggle = (nextUnit: DisplayUnit) => {
    if (nextUnit === unit) return;
    playSwitchClick();
    setDrafts({});
    onUnitChange(nextUnit);
  };

  return (
    <aside className="flex h-full flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div>
        {/* Panel Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-secondary)]">
              Tailoring Sheet
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-normal tracking-tight text-[var(--ink-primary)]">
              Body Profile
            </h2>
          </div>

          {/* Unit Toggle */}
          <div
            role="group"
            aria-label="Measurement unit"
            className="inline-flex border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-0.5"
          >
            {(["cm", "in"] as const).map((u) => {
              const active = unit === u;
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => handleUnitToggle(u)}
                  className={`px-2.5 py-1 font-mono text-xs uppercase tracking-wider transition-colors ${
                    active
                      ? "bg-[var(--ink-primary)] text-[var(--bg-card)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {u}
                </button>
              );
            })}
          </div>
        </div>

        {/* Compartment 1: Department, Category, Fit */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-secondary)]">
              Department
            </label>
            <div className="mt-1.5 grid grid-cols-3 divide-x divide-[var(--border-hairline)] border border-[var(--border-hairline)]">
              {(
                [
                  { value: "men", label: "Men" },
                  { value: "women", label: "Women" },
                  { value: "unisex", label: "Unisex" },
                ] as const
              ).map((opt) => {
                const active = gender === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      if (gender !== opt.value) playSwitchClick();
                      onGenderChange(opt.value);
                    }}
                    className={`py-2.5 text-xs font-medium transition-colors sm:py-2 ${
                      active
                        ? "bg-[var(--ink-primary)] text-[var(--bg-card)]"
                        : "bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-secondary)]">
              Category
            </label>
            <div className="mt-1.5 grid grid-cols-2 divide-x divide-[var(--border-hairline)] border border-[var(--border-hairline)]">
              {(
                [
                  { value: "tops", label: "Tops" },
                  { value: "bottoms", label: "Bottoms" },
                ] as const
              ).map((opt) => {
                const active = category === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      if (category !== opt.value) playSwitchClick();
                      onCategoryChange(opt.value);
                    }}
                    className={`py-2.5 text-xs font-medium transition-colors sm:py-2 ${
                      active
                        ? "bg-[var(--ink-primary)] text-[var(--bg-card)]"
                        : "bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Fit Preference */}
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-secondary)]">
              Fit Preference
            </label>
            <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
              Internal offset
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-3 divide-x divide-[var(--border-hairline)] border border-[var(--border-hairline)]">
            {FIT_OPTIONS.map((opt) => {
              const active = fitPreference === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    if (fitPreference !== opt.value) playSwitchClick();
                    onFitPreferenceChange(opt.value);
                  }}
                  className={`px-2 py-2.5 text-center transition-colors sm:py-2 ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  <span className="block text-xs font-medium">{opt.label}</span>
                  <span
                    className={`mt-0.5 block font-mono text-[10px] ${
                      active
                        ? "text-[var(--accent-ink)]/80"
                        : "text-[var(--ink-secondary)]"
                    }`}
                  >
                    {opt.offset}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Compartment 2: Measurements Grid */}
        <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-secondary)]">
              Measurements ({unit})
            </span>
            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                setDrafts({});
                onResetDefaults();
              }}
              className="font-mono text-[11px] text-[var(--ink-secondary)] underline decoration-[var(--border-hairline)] underline-offset-4 transition-colors hover:text-[var(--ink-primary)]"
            >
              Reset sample
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {MEASUREMENT_FIELDS.map((field) => {
              const primary = isPrimaryMetric(field.key);
              const cmVal = measurementsCm[field.key];
              const displayVal =
                drafts[field.key] ?? toDisplayValue(cmVal, unit);

              return (
                <div
                  key={field.key}
                  onMouseEnter={() => onActiveMetricChange(field.key)}
                  onMouseLeave={() => onActiveMetricChange(null)}
                  onTouchStart={() => onActiveMetricChange(field.key)}
                  className={`flex items-center justify-between gap-2 border px-3 py-3 transition-colors focus-within:border-[var(--accent)] focus-within:bg-[var(--bg-sheet)] sm:py-2.5 ${
                    primary
                      ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]/35"
                      : "border-[var(--border-hairline)] bg-[var(--bg-card)]"
                  } ${field.key === "inseam" ? "sm:col-span-2" : ""}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor={`input-${field.key}`}
                        className="text-xs font-medium text-[var(--ink-primary)]"
                      >
                        {field.label}
                      </label>
                      {primary && (
                        <span className="border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-1 py-0.2 font-mono text-[9px] uppercase tracking-wider text-[var(--accent)]">
                          Key
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--ink-secondary)]">
                      {cmVal
                        ? unit === "in"
                          ? `${Math.round(cmVal * 10) / 10} cm`
                          : `${cmToInches(cmVal)} in`
                        : field.hint}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-baseline gap-1">
                    <input
                      id={`input-${field.key}`}
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0"
                      placeholder={
                        unit === "in" ? field.placeholderIn : field.placeholderCm
                      }
                      value={displayVal}
                      onFocus={() => onActiveMetricChange(field.key)}
                      onChange={(e) =>
                        handleInputChange(field.key, e.target.value)
                      }
                      onBlur={() => handleInputBlur(field.key)}
                      className="w-20 border-b border-[var(--border-hairline)] bg-transparent py-0.5 text-right font-mono text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/40 focus:border-[var(--accent)] focus:outline-none sm:w-16 sm:text-sm"
                    />
                    <span className="w-4 font-mono text-[11px] text-[var(--ink-secondary)]">
                      {unit}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Compartment 3: Collapsible Tailoring Guide */}
      <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
        <button
          type="button"
          onClick={() => {
            const next = !guideOpen;
            playCompartmentToggle(next);
            setGuideOpen(next);
          }}
          aria-expanded={guideOpen}
          className="flex w-full items-center justify-between py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <span>
            {hasHydrated ? "Saved locally · " : ""}How sizing is calibrated
          </span>
          <span className="text-xs">{guideOpen ? "−" : "+"}</span>
        </button>

        {guideOpen && (
          <div className="mt-2 space-y-1.5 border border-[var(--border-subtle)] bg-[var(--bg-sheet)] p-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <p>
              <strong className="font-medium text-[var(--ink-primary)]">
                Primary weighting:
              </strong>{" "}
              Chest anchors Tops; Waist and Inseam anchor Bottoms. Remaining
              measurements act as tie-breakers.
            </p>
            <p>
              <strong className="font-medium text-[var(--ink-primary)]">
                Body vs. Garment charts:
              </strong>{" "}
              Brands publishing finished garment dimensions (e.g. Uniqlo)
              automatically receive standard ease allowance (+5 cm chest, +2 cm
              waist) before matching.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
