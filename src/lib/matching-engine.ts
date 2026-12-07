import type { ChartBundle } from "./repository";
import type {
  AdjacentSizeHint,
  BrandMatchResult,
  Category,
  FitPreference,
  MatchRequest,
  MatchResponse,
  MeasurementType,
  MetricEvaluation,
  MetricFitStatus,
  MetricKey,
  SizeEntryRow,
} from "./types";

export const FIT_PREFERENCE_OFFSET_CM: Record<FitPreference, number> = {
  slim: -1.5,
  regular: 0,
  relaxed: 2.5,
};

const GARMENT_EASE_CM: Record<Category, Record<MetricKey, number>> = {
  tops: {
    chest: 5.0,
    waist: 4.0,
    hips: 3.0,
    inseam: 0,
    height: 0,
  },
  bottoms: {
    chest: 0,
    waist: 2.0,
    hips: 4.0,
    inseam: 0,
    height: 0,
  },
};

interface MetricConfig {
  key: MetricKey;
  label: string;
  weight: number;
  isPrimary: boolean;
  appliesFitOffset: boolean;
  penaltyPerCm: number;
}

const METRIC_CONFIGS: Record<Category, MetricConfig[]> = {
  tops: [
    {
      key: "chest",
      label: "Chest",
      weight: 0.58,
      isPrimary: true,
      appliesFitOffset: true,
      penaltyPerCm: 5.8,
    },
    {
      key: "waist",
      label: "Waist",
      weight: 0.22,
      isPrimary: false,
      appliesFitOffset: true,
      penaltyPerCm: 3.6,
    },
    {
      key: "hips",
      label: "Hips",
      weight: 0.1,
      isPrimary: false,
      appliesFitOffset: true,
      penaltyPerCm: 3.0,
    },
    {
      key: "height",
      label: "Height",
      weight: 0.1,
      isPrimary: false,
      appliesFitOffset: false,
      penaltyPerCm: 2.2,
    },
  ],
  bottoms: [
    {
      key: "waist",
      label: "Waist",
      weight: 0.48,
      isPrimary: true,
      appliesFitOffset: true,
      penaltyPerCm: 6.0,
    },
    {
      key: "inseam",
      label: "Inseam",
      weight: 0.26,
      isPrimary: true,
      appliesFitOffset: false,
      penaltyPerCm: 3.5,
    },
    {
      key: "hips",
      label: "Hips",
      weight: 0.18,
      isPrimary: false,
      appliesFitOffset: true,
      penaltyPerCm: 4.0,
    },
    {
      key: "height",
      label: "Height",
      weight: 0.08,
      isPrimary: false,
      appliesFitOffset: false,
      penaltyPerCm: 2.0,
    },
  ],
};

function getEntryBounds(
  entry: SizeEntryRow,
  metric: MetricKey
): [number, number] | null {
  switch (metric) {
    case "chest":
      return entry.chest_min_cm != null && entry.chest_max_cm != null
        ? [entry.chest_min_cm, entry.chest_max_cm]
        : null;
    case "waist":
      return entry.waist_min_cm != null && entry.waist_max_cm != null
        ? [entry.waist_min_cm, entry.waist_max_cm]
        : null;
    case "hips":
      return entry.hips_min_cm != null && entry.hips_max_cm != null
        ? [entry.hips_min_cm, entry.hips_max_cm]
        : null;
    case "inseam":
      return entry.inseam_min_cm != null && entry.inseam_max_cm != null
        ? [entry.inseam_min_cm, entry.inseam_max_cm]
        : null;
    case "height":
      return entry.height_min_cm != null && entry.height_max_cm != null
        ? [entry.height_min_cm, entry.height_max_cm]
        : null;
  }
}

function getEaseAllowance(
  measurementType: MeasurementType,
  category: Category,
  metric: MetricKey
): number {
  if (measurementType !== "garment") return 0;
  return GARMENT_EASE_CM[category][metric] ?? 0;
}

function evaluateMetric(
  config: MetricConfig,
  userBodyCm: number,
  bounds: [number, number],
  measurementType: MeasurementType,
  category: Category,
  fitOffsetCm: number
): { evaluation: MetricEvaluation; score: number } {
  const [minCm, maxCm] = bounds;
  const easeAppliedCm = getEaseAllowance(measurementType, category, config.key);
  const appliedFitOffset = config.appliesFitOffset ? fitOffsetCm : 0;
  const effectiveCm = round1(userBodyCm + easeAppliedCm + appliedFitOffset);

  const span = Math.max(1, maxCm - minCm);
  const positionRatio = (effectiveCm - minCm) / span;

  let status: MetricFitStatus;
  let score: number;

  if (effectiveCm < minCm) {
    status = "below_range";
    const delta = minCm - effectiveCm;
    score = Math.max(0, 86 - delta * config.penaltyPerCm);
  } else if (effectiveCm > maxCm) {
    status = "above_range";
    const delta = effectiveCm - maxCm;
    score = Math.max(0, 86 - delta * config.penaltyPerCm);
  } else {
    const distFromCenter = Math.abs(positionRatio - 0.5) * 2;
    score = 100 - distFromCenter * 12;
    if (positionRatio < 0.2) {
      status = "roomy";
    } else if (positionRatio > 0.8) {
      status = "snug";
    } else {
      status = "optimal";
    }
  }

  return {
    evaluation: {
      metric: config.key,
      label: config.label,
      is_primary: config.isPrimary,
      user_body_cm: round1(userBodyCm),
      ease_applied_cm: easeAppliedCm,
      fit_offset_cm: appliedFitOffset,
      effective_cm: effectiveCm,
      min_cm: minCm,
      max_cm: maxCm,
      position_ratio: Math.round(positionRatio * 100) / 100,
      status,
    },
    score,
  };
}

interface ScoredEntry {
  entry: SizeEntryRow;
  confidence: number;
  rawScore: number;
  evaluations: MetricEvaluation[];
  primaryEval: MetricEvaluation | null;
}

function scoreEntry(
  entry: SizeEntryRow,
  request: MatchRequest,
  measurementType: MeasurementType,
  fitOffsetCm: number
): ScoredEntry {
  const configs = METRIC_CONFIGS[request.category];
  let weightedSum = 0;
  let totalWeight = 0;
  const evaluations: MetricEvaluation[] = [];

  for (const config of configs) {
    const userValue = request.measurements[config.key];
    if (typeof userValue !== "number" || !Number.isFinite(userValue) || userValue <= 0) {
      continue;
    }

    const bounds = getEntryBounds(entry, config.key);
    if (!bounds) continue;

    const { evaluation, score } = evaluateMetric(
      config,
      userValue,
      bounds,
      measurementType,
      request.category,
      fitOffsetCm
    );
    evaluations.push(evaluation);
    weightedSum += score * config.weight;
    totalWeight += config.weight;
  }

  const rawScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
  const confidence = Math.max(0, Math.min(100, Math.round(rawScore)));
  const primaryEval =
    evaluations.find((ev) => ev.is_primary) ?? evaluations[0] ?? null;

  return {
    entry,
    confidence,
    rawScore,
    evaluations,
    primaryEval,
  };
}

function buildFitNote(
  best: ScoredEntry,
  second: ScoredEntry | undefined,
  request: MatchRequest
): { fitNote: string; adjacentSize?: AdjacentSizeHint } {
  const primary = best.primaryEval;
  if (!primary) {
    return { fitNote: "Matched on available measurements" };
  }

  let adjacentSize: AdjacentSizeHint | undefined;
  const isAdjacent =
    second && Math.abs(best.entry.sort_order - second.entry.sort_order) === 1;
  const scoreClose = second ? best.rawScore - second.rawScore <= 5.5 : false;
  const nearEdge =
    primary.position_ratio >= 0.84 || primary.position_ratio <= 0.16;

  if (second && isAdjacent && (scoreClose || nearEdge)) {
    const direction =
      second.entry.sort_order > best.entry.sort_order ? "up" : "down";
    adjacentSize = {
      size_label: second.entry.size_label,
      direction,
      confidence_score: second.confidence,
    };

    if (direction === "up") {
      return {
        fitNote: `Between ${best.entry.size_label} and ${second.entry.size_label} — size up for a relaxed fit`,
        adjacentSize,
      };
    }
    return {
      fitNote: `Between ${second.entry.size_label} and ${best.entry.size_label} — size down for a closer fit`,
      adjacentSize,
    };
  }

  const primaryLabel = primary.label.toLowerCase();

  if (primary.status === "above_range") {
    return {
      fitNote: `Slightly snug at ${primaryLabel} — consider sizing up if between cuts`,
      adjacentSize,
    };
  }
  if (primary.status === "snug") {
    return {
      fitNote: `Slightly snug at ${primaryLabel}`,
      adjacentSize,
    };
  }
  if (primary.status === "below_range") {
    return {
      fitNote: `Generous room at ${primaryLabel}`,
      adjacentSize,
    };
  }
  if (primary.status === "roomy") {
    return {
      fitNote: `Slightly relaxed through ${primaryLabel}`,
      adjacentSize,
    };
  }

  // Primary is optimal — check secondary measurements / inseam for nuance
  if (request.category === "bottoms") {
    const inseamEval = best.evaluations.find((ev) => ev.metric === "inseam");
    if (inseamEval?.status === "above_range") {
      return {
        fitNote: "True to size at waist · Inseam runs slightly short",
        adjacentSize,
      };
    }
    if (inseamEval?.status === "below_range") {
      return {
        fitNote: "True to size at waist · Inseam runs slightly long",
        adjacentSize,
      };
    }
    const hipsEval = best.evaluations.find((ev) => ev.metric === "hips");
    if (hipsEval?.status === "above_range" || hipsEval?.status === "snug") {
      return {
        fitNote: "True to size at waist · Closer fit through hips",
        adjacentSize,
      };
    }
  } else {
    const waistEval = best.evaluations.find((ev) => ev.metric === "waist");
    if (waistEval?.status === "above_range" || waistEval?.status === "snug") {
      return {
        fitNote: "True to size at chest · Closer fit at waist",
        adjacentSize,
      };
    }
  }

  return { fitNote: "True to size", adjacentSize };
}

function summarizeEase(
  measurementType: MeasurementType,
  category: Category
): string {
  if (measurementType === "body") {
    return "Body chart · 0 cm ease";
  }
  if (category === "tops") {
    return "Garment chart · +5 cm chest ease";
  }
  return "Garment chart · +2 cm waist ease";
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function matchBrandSizes(
  bundles: ChartBundle[],
  request: MatchRequest
): MatchResponse {
  const fitOffsetCm = FIT_PREFERENCE_OFFSET_CM[request.fit_preference];

  const results: BrandMatchResult[] = bundles.map(({ brand, chart, entries }) => {
    const scored = entries
      .map((entry) =>
        scoreEntry(entry, request, chart.measurement_type, fitOffsetCm)
      )
      .sort((a, b) => b.rawScore - a.rawScore);

    const best = scored[0];
    const second = scored[1];
    const { fitNote, adjacentSize } = buildFitNote(best, second, request);

    return {
      brand_id: brand.id,
      brand_name: brand.name,
      brand_slug: brand.slug,
      origin: brand.origin,
      fit_tendency: brand.fit_tendency,
      chart_id: chart.id,
      measurement_type: chart.measurement_type,
      ease_notes: chart.ease_notes,
      ease_applied_summary: summarizeEase(
        chart.measurement_type,
        request.category
      ),
      recommended_size: best.entry.size_label,
      confidence_score: best.confidence,
      fit_note: fitNote,
      primary_metric_eval: best.primaryEval,
      metric_evaluations: best.evaluations,
      adjacent_size: adjacentSize,
    };
  });

  // Sort highest confidence first, then brand name alphabetically
  results.sort(
    (a, b) =>
      b.confidence_score - a.confidence_score ||
      a.brand_name.localeCompare(b.brand_name)
  );

  return {
    query: request,
    applied_fit_offset_cm: fitOffsetCm,
    results,
  };
}
