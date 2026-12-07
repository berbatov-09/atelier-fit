export type Gender = "men" | "women" | "unisex";
export type Category = "tops" | "bottoms";
export type MeasurementType = "body" | "garment";
export type FitPreference = "slim" | "regular" | "relaxed";
export type DisplayUnit = "cm" | "in";

export type MetricKey = "chest" | "waist" | "hips" | "inseam" | "height";

/**
 * Mirrors SQL table: `brands`
 * Primary key: `id`
 */
export interface BrandRow {
  id: string;
  name: string;
  slug: string;
  origin: string;
  fit_tendency: string;
  description: string;
}

/**
 * Mirrors SQL table: `size_charts`
 * Foreign key: `brand_id` -> `brands.id`
 */
export interface SizeChartRow {
  id: string;
  brand_id: string;
  gender: Gender;
  category: Category;
  measurement_type: MeasurementType;
  unit: "cm";
  ease_notes: string;
}

/**
 * Mirrors SQL table: `size_entries`
 * Foreign key: `size_chart_id` -> `size_charts.id`
 * All measurements are stored internally in centimeters (cm).
 */
export interface SizeEntryRow {
  id: string;
  size_chart_id: string;
  size_label: string;
  sort_order: number;
  chest_min_cm: number | null;
  chest_max_cm: number | null;
  waist_min_cm: number | null;
  waist_max_cm: number | null;
  hips_min_cm: number | null;
  hips_max_cm: number | null;
  inseam_min_cm: number | null;
  inseam_max_cm: number | null;
  height_min_cm: number | null;
  height_max_cm: number | null;
}

/**
 * Relational JSON seed structure mirroring PostgreSQL / Supabase tables.
 */
export interface SizingDatabase {
  brands: BrandRow[];
  size_charts: SizeChartRow[];
  size_entries: SizeEntryRow[];
}

export interface UserMeasurementsCm {
  height?: number;
  chest?: number;
  waist?: number;
  hips?: number;
  inseam?: number;
}

export interface MatchRequest {
  gender: Gender;
  category: Category;
  fit_preference: FitPreference;
  measurements: UserMeasurementsCm;
}

export type MetricFitStatus =
  | "optimal"
  | "snug"
  | "roomy"
  | "below_range"
  | "above_range";

export interface MetricEvaluation {
  metric: MetricKey;
  label: string;
  is_primary: boolean;
  user_body_cm: number;
  ease_applied_cm: number;
  fit_offset_cm: number;
  effective_cm: number;
  min_cm: number;
  max_cm: number;
  /** 0 = min_cm, 0.5 = center, 1 = max_cm; <0 or >1 indicates outside range */
  position_ratio: number;
  status: MetricFitStatus;
}

export interface AdjacentSizeHint {
  size_label: string;
  direction: "down" | "up";
  confidence_score: number;
}

export interface BrandMatchResult {
  brand_id: string;
  brand_name: string;
  brand_slug: string;
  origin: string;
  fit_tendency: string;
  chart_id: string;
  measurement_type: MeasurementType;
  ease_notes: string;
  ease_applied_summary: string;
  recommended_size: string;
  confidence_score: number;
  fit_note: string;
  primary_metric_eval: MetricEvaluation | null;
  metric_evaluations: MetricEvaluation[];
  adjacent_size?: AdjacentSizeHint;
}

export interface MatchResponse {
  query: MatchRequest;
  applied_fit_offset_cm: number;
  results: BrandMatchResult[];
}
