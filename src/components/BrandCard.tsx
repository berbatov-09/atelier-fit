"use client";

import type { BrandMatchResult, DisplayUnit } from "@/lib/types";
import { formatMeasurement, formatRange } from "@/lib/units";
import { BrandLogo } from "./BrandLogo";
import { RangeIndicator } from "./RangeIndicator";

interface BrandCardProps {
  result: BrandMatchResult;
  unit: DisplayUnit;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

export function BrandCard({
  result,
  unit,
  isExpanded,
  onToggleExpand,
}: BrandCardProps) {
  const secondaryEvals = result.metric_evaluations.filter(
    (ev) => ev.metric !== result.primary_metric_eval?.metric
  );

  // Compact mini-bar progress for collapsed preview
  const primaryPos = result.primary_metric_eval
    ? Math.max(4, Math.min(96, result.primary_metric_eval.position_ratio * 100))
    : 50;

  return (
    <article className="flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-card)] transition-colors hover:border-[var(--ink-primary)]/40">
      <div className="p-5 sm:p-6">
        {/* Top Header: Logo + Brand + Spec Type */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <BrandLogo slug={result.brand_slug} name={result.brand_name} />
            <div className="min-w-0">
              <h3 className="truncate font-serif text-xl font-normal tracking-tight text-[var(--ink-primary)]">
                {result.brand_name}
              </h3>
              <p className="truncate text-xs text-[var(--ink-secondary)]">
                {result.origin} · {result.fit_tendency}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
              result.measurement_type === "garment"
                ? "border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-sheet)] text-[var(--ink-secondary)]"
            }`}
          >
            {result.measurement_type === "garment" ? "Garment" : "Body"}
          </span>
        </div>

        {/* Core Focal Row: Size + Confidence */}
        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
              Recommended Size
            </span>
            <span className="mt-1 block font-serif text-4xl font-normal leading-none tracking-tight text-[var(--ink-primary)] sm:text-5xl">
              {result.recommended_size}
            </span>
          </div>

          <div className="text-right">
            <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
              Match
            </span>
            <span className="mt-1 inline-block border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-sm font-medium text-[var(--accent)]">
              {result.confidence_score}%
            </span>
          </div>
        </div>

        {/* Concise Fit Note */}
        <div className="mt-4 border-l-2 border-[var(--accent)] bg-[var(--bg-sheet)] px-3 py-2">
          <p className="text-sm leading-snug text-[var(--ink-primary)]">
            {result.fit_note}
          </p>
        </div>

        {/* Minimal inline position hairline (always scannable without clutter) */}
        {result.primary_metric_eval && !isExpanded && (
          <div className="mt-4 flex items-center gap-3">
            <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
              {result.primary_metric_eval.label}
            </span>
            <div className="relative h-1.5 flex-1 bg-[var(--border-subtle)]">
              <div
                className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)]"
                style={{ left: `${primaryPos}%` }}
              />
            </div>
            <span className="shrink-0 font-mono text-[10px] text-[var(--ink-secondary)]">
              {formatRange(
                result.primary_metric_eval.min_cm,
                result.primary_metric_eval.max_cm,
                unit
              )}
            </span>
          </div>
        )}
      </div>

      {/* Click-to-Reveal Compartment Trigger */}
      <button
        type="button"
        onClick={onToggleExpand}
        aria-expanded={isExpanded}
        className="flex w-full items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-sheet)]/70 px-5 py-2.5 text-left font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)] sm:px-6"
      >
        <span>{isExpanded ? "Hide Fit Breakdown" : "Inspect Fit Range & Specs"}</span>
        <span className="text-sm leading-none">{isExpanded ? "−" : "+"}</span>
      </button>

      {/* Expandable Compartment */}
      {isExpanded && (
        <div className="space-y-4 border-t border-[var(--border-subtle)] bg-[var(--bg-sheet)]/40 px-5 py-4 sm:px-6">
          {/* Ease & Adjacent Info */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
            <span>{result.ease_notes}</span>
            {result.adjacent_size && (
              <span className="font-mono text-[11px] text-[var(--ink-primary)]">
                Alt: {result.adjacent_size.size_label} (
                {result.adjacent_size.confidence_score}%)
              </span>
            )}
          </div>

          {/* Detailed Range Ruler */}
          {result.primary_metric_eval && (
            <div className="border-t border-[var(--border-subtle)] pt-3.5">
              <RangeIndicator
                evaluation={result.primary_metric_eval}
                unit={unit}
              />
            </div>
          )}

          {/* Secondary Metric Breakdown */}
          {secondaryEvals.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] pt-3.5">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-secondary)]">
                Secondary Measurements
              </p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                {secondaryEvals.map((ev) => (
                  <div
                    key={ev.metric}
                    className="border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                        {ev.label}
                        {ev.is_primary ? " *" : ""}
                      </span>
                      <span className="font-mono text-[11px] font-medium text-[var(--ink-primary)]">
                        {formatMeasurement(ev.effective_cm, unit)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--ink-secondary)]">
                      Range: {formatRange(ev.min_cm, ev.max_cm, unit)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
