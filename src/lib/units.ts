import type { DisplayUnit } from "./types";

const CM_PER_INCH = 2.54;

export function cmToInches(cm: number): number {
  return Math.round((cm / CM_PER_INCH) * 10) / 10;
}

export function inchesToCm(inches: number): number {
  return Math.round(inches * CM_PER_INCH * 10) / 10;
}

export function toDisplayValue(cm: number | undefined, unit: DisplayUnit): string {
  if (cm == null || !Number.isFinite(cm) || cm <= 0) return "";
  const val = unit === "in" ? cmToInches(cm) : Math.round(cm * 10) / 10;
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function formatMeasurement(cm: number, unit: DisplayUnit): string {
  const val = unit === "in" ? cmToInches(cm) : Math.round(cm * 10) / 10;
  const numStr = Number.isInteger(val) ? String(val) : val.toFixed(1);
  return `${numStr} ${unit}`;
}

export function formatRange(
  minCm: number,
  maxCm: number,
  unit: DisplayUnit
): string {
  const minVal = unit === "in" ? cmToInches(minCm) : Math.round(minCm * 10) / 10;
  const maxVal = unit === "in" ? cmToInches(maxCm) : Math.round(maxCm * 10) / 10;
  const minStr = Number.isInteger(minVal) ? String(minVal) : minVal.toFixed(1);
  const maxStr = Number.isInteger(maxVal) ? String(maxVal) : maxVal.toFixed(1);
  return `${minStr}–${maxStr} ${unit}`;
}
