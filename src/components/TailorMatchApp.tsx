"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  bindMobileAudioUnlock,
  playMatchChime,
  playSwitchClick,
  playThemeSwitch,
  setSoundEnabled,
} from "@/lib/sound";
import type {
  BrandMatchResult,
  Category,
  DisplayUnit,
  FitPreference,
  Gender,
  MatchResponse,
  MetricKey,
  UserMeasurementsCm,
} from "@/lib/types";
import { BodySkeletonPreview } from "./BodySkeletonPreview";
import { MeasurementPanel } from "./MeasurementPanel";
import { ResultsDashboard } from "./ResultsDashboard";

const STORAGE_KEY = "unisizefit:profile:v1";
const LEGACY_STORAGE_KEY = "atelier-fit:profile:v2";

type ThemeMode = "light" | "dark";

const SAMPLE_PRESETS: Record<Gender, UserMeasurementsCm> = {
  men: {
    height: 178,
    chest: 98,
    waist: 83,
    hips: 98,
    inseam: 80,
  },
  women: {
    height: 166,
    chest: 90,
    waist: 72,
    hips: 97,
    inseam: 76,
  },
  unisex: {
    height: 173,
    chest: 94,
    waist: 78,
    hips: 97,
    inseam: 78,
  },
};

interface StoredProfile {
  gender: Gender;
  category: Category;
  fitPreference: FitPreference;
  unit: DisplayUnit;
  theme: ThemeMode;
  soundOn: boolean;
  measurementsCm: UserMeasurementsCm;
}

const DEFAULT_PROFILE: StoredProfile = {
  gender: "men",
  category: "tops",
  fitPreference: "regular",
  unit: "cm",
  theme: "light",
  soundOn: true,
  measurementsCm: SAMPLE_PRESETS.men,
};

function sanitizeProfile(raw: unknown): StoredProfile {
  if (typeof raw !== "object" || raw === null) {
    return DEFAULT_PROFILE;
  }
  const parsed = raw as Partial<StoredProfile>;
  return {
    gender:
      parsed.gender === "men" ||
      parsed.gender === "women" ||
      parsed.gender === "unisex"
        ? parsed.gender
        : DEFAULT_PROFILE.gender,
    category:
      parsed.category === "tops" || parsed.category === "bottoms"
        ? parsed.category
        : DEFAULT_PROFILE.category,
    fitPreference:
      parsed.fitPreference === "slim" ||
      parsed.fitPreference === "regular" ||
      parsed.fitPreference === "relaxed"
        ? parsed.fitPreference
        : DEFAULT_PROFILE.fitPreference,
    unit:
      parsed.unit === "cm" || parsed.unit === "in"
        ? parsed.unit
        : DEFAULT_PROFILE.unit,
    theme:
      parsed.theme === "dark" || parsed.theme === "light"
        ? parsed.theme
        : DEFAULT_PROFILE.theme,
    soundOn: typeof parsed.soundOn === "boolean" ? parsed.soundOn : true,
    measurementsCm: {
      ...DEFAULT_PROFILE.measurementsCm,
      ...(parsed.measurementsCm ?? {}),
    },
  };
}

let cachedRawProfile: string | null | undefined;
let cachedProfile: StoredProfile = DEFAULT_PROFILE;
const listeners = new Set<() => void>();

function subscribeProfile(callback: () => void): () => void {
  listeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cachedRawProfile = undefined;
      callback();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getClientProfileSnapshot(): StoredProfile {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw !== cachedRawProfile) {
      cachedRawProfile = raw;
      cachedProfile = raw ? sanitizeProfile(JSON.parse(raw)) : DEFAULT_PROFILE;
    }
    return cachedProfile;
  } catch {
    return DEFAULT_PROFILE;
  }
}

function getServerProfileSnapshot(): StoredProfile {
  return DEFAULT_PROFILE;
}

function writeProfileSnapshot(updater: (prev: StoredProfile) => StoredProfile) {
  const next = updater(getClientProfileSnapshot());
  const serialized = JSON.stringify(next);
  cachedRawProfile = serialized;
  cachedProfile = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
  for (const listener of listeners) {
    listener();
  }
}

const emptySubscribe = () => () => {};

export function TailorMatchApp() {
  const profile = useSyncExternalStore(
    subscribeProfile,
    getClientProfileSnapshot,
    getServerProfileSnapshot
  );
  const hasHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [results, setResults] = useState<BrandMatchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeMetric, setActiveMetric] = useState<MetricKey | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const hasFetchedOnceRef = useRef(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    if (!hasHydrated) return;
    document.documentElement.classList.toggle("dark", profile.theme === "dark");
  }, [profile.theme, hasHydrated]);

  // Sync sound engine flag & bind mobile audio unlock
  useEffect(() => {
    setSoundEnabled(profile.soundOn);
    bindMobileAudioUnlock();
  }, [profile.soundOn]);

  const hasMeasurements = useMemo(
    () =>
      Object.values(profile.measurementsCm).some(
        (v) => typeof v === "number" && Number.isFinite(v) && v > 0
      ),
    [profile.measurementsCm]
  );

  // Fetch matching sizes from /api/match
  useEffect(() => {
    if (!hasHydrated || !hasMeasurements) {
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gender: profile.gender,
            category: profile.category,
            fit_preference: profile.fitPreference,
            measurements: profile.measurementsCm,
          }),
          signal: controller.signal,
        });

        const payload = (await response.json()) as
          | MatchResponse
          | { error?: string };

        if (!response.ok) {
          throw new Error(
            "error" in payload && payload.error
              ? payload.error
              : "Failed to compute size matches."
          );
        }

        setResults((payload as MatchResponse).results);
        if (hasFetchedOnceRef.current) {
          playMatchChime();
        }
        hasFetchedOnceRef.current = true;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error ? err.message : "Unexpected error matching sizes."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 120);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    profile.gender,
    profile.category,
    profile.fitPreference,
    profile.measurementsCm,
    hasHydrated,
    hasMeasurements,
  ]);

  const handleGenderChange = useCallback((gender: Gender) => {
    writeProfileSnapshot((prev) => ({ ...prev, gender }));
  }, []);

  const handleCategoryChange = useCallback((category: Category) => {
    writeProfileSnapshot((prev) => ({ ...prev, category }));
  }, []);

  const handleFitPreferenceChange = useCallback(
    (fitPreference: FitPreference) => {
      writeProfileSnapshot((prev) => ({ ...prev, fitPreference }));
    },
    []
  );

  const handleUnitChange = useCallback((unit: DisplayUnit) => {
    writeProfileSnapshot((prev) => ({ ...prev, unit }));
  }, []);

  const handleMeasurementChange = useCallback(
    (metric: MetricKey, valueCm: number | undefined) => {
      writeProfileSnapshot((prev) => ({
        ...prev,
        measurementsCm: {
          ...prev.measurementsCm,
          [metric]: valueCm,
        },
      }));
    },
    []
  );

  const handleResetDefaults = useCallback(() => {
    writeProfileSnapshot((prev) => ({
      ...prev,
      measurementsCm: { ...SAMPLE_PRESETS[prev.gender] },
    }));
  }, []);

  const handleToggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = profile.theme === "dark" ? "light" : "dark";
    playThemeSwitch(nextTheme === "dark");
    writeProfileSnapshot((prev) => ({ ...prev, theme: nextTheme }));
  }, [profile.theme]);

  const handleToggleSound = useCallback(() => {
    const nextSound = !profile.soundOn;
    setSoundEnabled(nextSound);
    if (nextSound) {
      playSwitchClick();
    }
    writeProfileSnapshot((prev) => ({ ...prev, soundOn: nextSound }));
  }, [profile.soundOn]);

  return (
    <div className="min-h-screen bg-[var(--bg-sheet)] text-[var(--ink-primary)] transition-colors duration-200">
      {/* Editorial Masthead */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-sheet)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:py-6">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--ink-secondary)]">
              Cross-Brand Sizing &amp; Tailoring Index
            </p>
            <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              UnisizeFit
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Sound Toggle */}
            <button
              type="button"
              onClick={handleToggleSound}
              aria-pressed={profile.soundOn}
              className="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)]/40"
            >
              <svg
                viewBox="0 0 20 20"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path d="M3 8h3.5L11 4.5v11L6.5 12H3z" />
                {profile.soundOn ? (
                  <path d="M14 7a4.2 4.2 0 0 1 0 6M16.2 5a7 7 0 0 1 0 10" />
                ) : (
                  <path d="M14 7.5l4 5M18 7.5l-4 5" />
                )}
              </svg>
              <span>{profile.soundOn ? "Sound On" : "Muted"}</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-pressed={profile.theme === "dark"}
              className="inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)]/40"
            >
              {profile.theme === "dark" ? (
                <svg
                  viewBox="0 0 20 20"
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <circle cx="10" cy="10" r="3.5" />
                  <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 20 20"
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.5 6.5 0 1 0 8.4 8.4z" />
                </svg>
              )}
              <span>{profile.theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-8 sm:py-8">
        {/* Studio Row: Body Profile + Live Skeleton Model Side-by-Side */}
        <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <MeasurementPanel
              gender={profile.gender}
              category={profile.category}
              fitPreference={profile.fitPreference}
              unit={profile.unit}
              measurementsCm={profile.measurementsCm}
              hasHydrated={hasHydrated}
              onGenderChange={handleGenderChange}
              onCategoryChange={handleCategoryChange}
              onFitPreferenceChange={handleFitPreferenceChange}
              onUnitChange={handleUnitChange}
              onMeasurementChange={handleMeasurementChange}
              onActiveMetricChange={setActiveMetric}
              onResetDefaults={handleResetDefaults}
            />
          </div>

          <div className="lg:col-span-5">
            <BodySkeletonPreview
              gender={profile.gender}
              category={profile.category}
              fitPreference={profile.fitPreference}
              unit={profile.unit}
              measurementsCm={profile.measurementsCm}
              activeMetric={activeMetric}
            />
          </div>
        </section>

        {/* Results Grid with Click-to-Reveal Brand Compartments */}
        <ResultsDashboard
          results={hasMeasurements ? results : []}
          gender={profile.gender}
          category={profile.category}
          fitPreference={profile.fitPreference}
          unit={profile.unit}
          isLoading={hasMeasurements ? isLoading : false}
          error={hasMeasurements ? error : null}
          hasMeasurements={hasMeasurements}
        />
      </main>
    </div>
  );
}
