"use client";

import { useMemo, useState } from "react";
import { playCompartmentToggle, playSwitchClick } from "@/lib/sound";
import type {
  BrandMatchResult,
  Category,
  DisplayUnit,
  FitPreference,
  Gender,
} from "@/lib/types";
import { BrandCard } from "./BrandCard";

interface ResultsDashboardProps {
  results: BrandMatchResult[];
  gender: Gender;
  category: Category;
  fitPreference: FitPreference;
  unit: DisplayUnit;
  isLoading: boolean;
  error: string | null;
  hasMeasurements: boolean;
}

type SortMode = "confidence" | "alphabetical";

export function ResultsDashboard({
  results,
  gender,
  category,
  fitPreference,
  unit,
  isLoading,
  error,
  hasMeasurements,
}: ResultsDashboardProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("confidence");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? results.filter(
          (item) =>
            item.brand_name.toLowerCase().includes(q) ||
            item.fit_tendency.toLowerCase().includes(q)
        )
      : [...results];

    if (sortMode === "alphabetical") {
      filtered.sort((a, b) => a.brand_name.localeCompare(b.brand_name));
    } else {
      filtered.sort(
        (a, b) =>
          b.confidence_score - a.confidence_score ||
          a.brand_name.localeCompare(b.brand_name)
      );
    }

    return filtered;
  }, [results, searchQuery, sortMode]);

  const allExpanded =
    filteredResults.length > 0 &&
    filteredResults.every((r) => expandedIds.has(r.chart_id));

  const handleToggleCard = (chartId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      const opening = !next.has(chartId);
      playCompartmentToggle(opening);
      if (opening) {
        next.add(chartId);
      } else {
        next.delete(chartId);
      }
      return next;
    });
  };

  const handleToggleAll = () => {
    const opening = !allExpanded;
    playCompartmentToggle(opening);
    if (opening) {
      setExpandedIds(new Set(filteredResults.map((r) => r.chart_id)));
    } else {
      setExpandedIds(new Set());
    }
  };

  const genderLabel =
    gender === "men" ? "Men’s" : gender === "women" ? "Women’s" : "Unisex";
  const categoryLabel = category === "tops" ? "Tops" : "Bottoms";
  const fitLabel =
    fitPreference === "slim"
      ? "Slim (-1.5 cm)"
      : fitPreference === "relaxed"
        ? "Relaxed (+2.5 cm)"
        : "Regular (0 cm)";

  return (
    <section className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--ink-secondary)]">
            Cross-Brand Index
          </p>
          <h2 className="mt-1 font-serif text-2xl font-normal tracking-tight text-[var(--ink-primary)]">
            {genderLabel} {categoryLabel}
          </h2>
          <p className="mt-1 font-mono text-xs text-[var(--ink-secondary)]">
            {filteredResults.length} of {results.length} houses · {fitLabel}
          </p>
        </div>

        {/* Search, Sort & Compartment Expand Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-52 sm:flex-none">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by brand..."
              aria-label="Filter by brand name"
              className="w-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[var(--accent)] focus:outline-none sm:text-xs"
            />
          </div>

          <div
            role="group"
            aria-label="Sort results"
            className="inline-flex border border-[var(--border-hairline)] bg-[var(--bg-card)]"
          >
            {(
              [
                { value: "confidence", label: "Best Match" },
                { value: "alphabetical", label: "A–Z" },
              ] as const
            ).map((opt) => {
              const active = sortMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    if (sortMode !== opt.value) playSwitchClick();
                    setSortMode(opt.value);
                  }}
                  className={`px-3 py-2.5 font-mono text-[11px] uppercase tracking-wider transition-colors sm:py-2 ${
                    active
                      ? "bg-[var(--ink-primary)] text-[var(--bg-card)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {filteredResults.length > 0 && (
            <button
              type="button"
              onClick={handleToggleAll}
              className="border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2.5 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink-primary)]/40 hover:text-[var(--ink-primary)] sm:py-2"
            >
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
          )}
        </div>
      </div>

      {/* States */}
      {!hasMeasurements ? (
        <div className="border border-dashed border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
          <p className="font-serif text-xl text-[var(--ink-primary)]">
            Enter at least one measurement
          </p>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            Add your chest, waist, hips, inseam, or height in the tailoring
            sheet to compute cross-brand size recommendations.
          </p>
        </div>
      ) : error ? (
        <div className="border border-[var(--ink-primary)] bg-[var(--bg-card)] p-6">
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--ink-primary)]">
            Matching Error
          </p>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{error}</p>
        </div>
      ) : isLoading && results.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6"
            />
          ))}
        </div>
      ) : filteredResults.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
          <p className="font-serif text-xl text-[var(--ink-primary)]">
            No brands match &ldquo;{searchQuery}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              setSearchQuery("");
            }}
            className="mt-3 font-mono text-xs uppercase tracking-wider text-[var(--accent)] underline underline-offset-4"
          >
            Clear filter
          </button>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 items-start gap-5 transition-opacity duration-150 md:grid-cols-2 xl:grid-cols-3 ${
            isLoading ? "opacity-70" : "opacity-100"
          }`}
        >
          {filteredResults.map((result) => (
            <BrandCard
              key={result.chart_id}
              result={result}
              unit={unit}
              isExpanded={expandedIds.has(result.chart_id)}
              onToggleExpand={() => handleToggleCard(result.chart_id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
