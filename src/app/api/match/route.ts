import { NextResponse } from "next/server";
import { matchBrandSizes } from "@/lib/matching-engine";
import { sizingRepository } from "@/lib/repository";
import type {
  Category,
  FitPreference,
  Gender,
  MatchRequest,
  UserMeasurementsCm,
} from "@/lib/types";

const VALID_GENDERS: Gender[] = ["men", "women", "unisex"];
const VALID_CATEGORIES: Category[] = ["tops", "bottoms"];
const VALID_FITS: FitPreference[] = ["slim", "regular", "relaxed"];

function parsePositiveNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > 300) return undefined;
  return num;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<MatchRequest>;

    const gender = body.gender;
    const category = body.category;
    const fitPreference = body.fit_preference;

    if (!gender || !VALID_GENDERS.includes(gender)) {
      return NextResponse.json(
        { error: "Invalid or missing gender. Expected: men, women, or unisex." },
        { status: 400 }
      );
    }

    if (!category || !VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: "Invalid or missing category. Expected: tops or bottoms." },
        { status: 400 }
      );
    }

    if (!fitPreference || !VALID_FITS.includes(fitPreference)) {
      return NextResponse.json(
        {
          error:
            "Invalid or missing fit_preference. Expected: slim, regular, or relaxed.",
        },
        { status: 400 }
      );
    }

    const rawM = (body.measurements ?? {}) as Record<string, unknown>;
    const measurements: UserMeasurementsCm = {
      height: parsePositiveNumber(rawM.height),
      chest: parsePositiveNumber(rawM.chest),
      waist: parsePositiveNumber(rawM.waist),
      hips: parsePositiveNumber(rawM.hips),
      inseam: parsePositiveNumber(rawM.inseam),
    };

    const hasAnyMeasurement = Object.values(measurements).some(
      (v) => v !== undefined
    );
    if (!hasAnyMeasurement) {
      return NextResponse.json(
        { error: "Please provide at least one valid body measurement in cm." },
        { status: 400 }
      );
    }

    const validatedRequest: MatchRequest = {
      gender,
      category,
      fit_preference: fitPreference,
      measurements,
    };

    const bundles = await sizingRepository.getChartBundles(gender, category);
    const matchResponse = matchBrandSizes(bundles, validatedRequest);

    return NextResponse.json(matchResponse);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }
}
