"use client";

import type { DisplayUnit, MetricEvaluation } from "@/lib/types";
import { formatMeasurement, formatRange } from "@/lib/units";

interface RangeIndicatorProps {
  evaluation: MetricEvaluation;
  unit: DisplayUnit;
}

const STATUS_LABEL: Record<MetricEvaluation["status"], string> = {
  optimal: "In sweet spot",
  snug: "Upper edge (snug)",
  roomy: "Lower edge (roomy)",
  below_range: "Below range",
  above_range: "Above range",
};

export function RangeIndicator({ evaluation, unit }: RangeIndicatorProps) {
  const clampedRatio = Math.max(-0.35, Math.min(1.35, evaluation.position_ratio));
  const pinPercent = 15 + clampedRatio * 70;
  const clampedPinPercent = Math.max(2, Math.min(98, pinPercent));

  const isInside =
    evaluation.position_ratio >= 0 && evaluation.position_ratio <= 1;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-secondary)]">
            {evaluation.label} Range
          </span>
          <span className="font-mono text-[11px] text-[var(--ink-primary)]">
            {formatRange(evaluation.min_cm, evaluation.max_cm, unit)}
          </span>
        </div>
        <span className="font-mono text-[11px] text-[var(--accent)]">
          {STATUS_LABEL[evaluation.status]}
        </span>
      </div>

      {/* Tailoring Scale Track */}
      <div className="relative h-6 select-none">
        <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-[var(--border-subtle)]" />

        <div
          className="absolute top-1/2 h-[6px] -translate-y-1/2 border border-[var(--border-hairline)] bg-[var(--accent-soft)]"
          style={{ left: "15%", width: "70%" }}
        />

        <div
          className="absolute top-1/2 h-3 w-[1px] -translate-y-1/2 bg-[var(--ink-primary)]/40"
          style={{ left: "15%" }}
        />
        <div
          className="absolute top-1/2 h-3 w-[1px] -translate-y-1/2 bg-[var(--ink-primary)]/40"
          style={{ left: "85%" }}
        />

        <div
          className="absolute top-1/2 h-2 w-[1px] -translate-y-1/2 bg-[var(--border-hairline)]"
          style={{ left: "50%" }}
        />

        <div
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-200"
          style={{ left: `${clampedPinPercent}%` }}
          title={`Effective target: ${formatMeasurement(evaluation.effective_cm, unit)}`}
        >
          <div
            className={`h-3.5 w-3.5 rounded-full border-2 border-[var(--bg-card)] shadow-xs ${
              isInside ? "bg-[var(--accent)]" : "bg-[var(--ink-primary)]"
            }`}
          />
        </div>
      </div>

      {/* Scale Caption */}
      <div className="flex items-center justify-between font-mono text-[10px] text-[var(--ink-secondary)]">
        <span>Min {formatMeasurement(evaluation.min_cm, unit)}</span>
        <span className="text-[var(--ink-primary)]">
          Target: {formatMeasurement(evaluation.effective_cm, unit)}
          {evaluation.ease_applied_cm > 0
            ? ` (+${evaluation.ease_applied_cm}cm ease)`
            : ""}
        </span>
        <span>Max {formatMeasurement(evaluation.max_cm, unit)}</span>
      </div>
    </div>
  );
}
