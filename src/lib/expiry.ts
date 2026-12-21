import type { TrainingData } from "../types/training-data.ts";

const MAX_REAL_DATA_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Strava's API policy caps how long its data may be kept (7 days). Returns the
 * time real data must stop being shown, or null for mock data. An unparseable
 * timestamp counts as already expired.
 */
export function realDataExpiry(s: Pick<TrainingData, "source" | "generatedAt">): number | null {
  if (s.source !== "strava") return null;
  const t = Date.parse(s.generatedAt);
  return Number.isFinite(t) ? t + MAX_REAL_DATA_AGE_MS : Number.NEGATIVE_INFINITY;
}
