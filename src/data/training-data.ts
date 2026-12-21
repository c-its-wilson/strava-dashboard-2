import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { realDataExpiry } from "../lib/expiry.ts";
import { toPublicData } from "../lib/public-data.ts";
import { siteConfig } from "../site.config.ts";
import { DATA_FILENAME, DATA_VERSION, type TrainingData } from "../types/training-data.ts";

export const DATA_URL = `${import.meta.env.BASE_URL}data/${DATA_FILENAME}`;

export class DataError extends Error {
  readonly kind: "missing" | "invalid" | "network" | "stale";
  constructor(kind: DataError["kind"], message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "DataError";
    this.kind = kind;
  }
}

export async function fetchTrainingData(signal?: AbortSignal): Promise<TrainingData> {
  let res: Response;
  try {
    res = await fetch(DATA_URL, { signal, headers: { Accept: "application/json" } });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new DataError("network", "Couldn't load the training data. Check your connection and try again.", {
      cause: err,
    });
  }
  if (res.status === 404) {
    throw new DataError("missing", "No training data has been generated yet. Run `npm run sync` and reload.");
  }
  if (!res.ok) throw new DataError("network", `Loading the training data failed (HTTP ${res.status}).`);
  let data: unknown;
  try {
    data = await res.json();
  } catch (err) {
    throw new DataError("invalid", "The training data file is not valid JSON.", { cause: err });
  }
  if (!isTrainingData(data)) {
    throw new DataError("invalid", "The training data file has an unexpected format. Re-run `npm run sync`.");
  }
  const expiresAt = realDataExpiry(data);
  if (expiresAt !== null && !(Date.now() < expiresAt)) throw staleError();
  // Route shapes and identity only ever show on the local dev server. Production
  // builds also strip them from the data file (scripts/lib/publish-training-data.ts),
  // so this is a backstop.
  return toPublicData(data, { routes: !siteConfig.showRouteArt, identity: !siteConfig.showIdentity });
}

function staleError() {
  return new DataError(
    "stale",
    "The training data is more than 7 days old, so it's hidden. The scheduled sync has probably stopped - check the GitHub Actions runs.",
  );
}

function isTrainingData(v: unknown): v is TrainingData {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Partial<TrainingData>;
  return (
    s.version === DATA_VERSION &&
    typeof s.generatedAt === "string" &&
    (s.source === "strava" || s.source === "mock") &&
    typeof s.athlete === "object" &&
    s.athlete !== null &&
    Array.isArray(s.activities) &&
    Array.isArray(s.gear)
  );
}

export const trainingDataQuery = queryOptions({
  queryKey: ["training-data"],
  queryFn: ({ signal }) => fetchTrainingData(signal),
  staleTime: 10 * 60_000,
  retry: (failureCount, error) => !(error instanceof DataError && error.kind !== "network") && failureCount < 2,
});

export function useTrainingData(): TrainingData {
  const { data } = useSuspenseQuery(trainingDataQuery);
  const expiresAt = realDataExpiry(data);
  // fetchTrainingData only checks the age when it loads. A tab left open (or a
  // refetch whose "stale" error react-query swallows because cached data
  // exists) would otherwise keep showing real data past the 7-day limit.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (expiresAt === null || !Number.isFinite(expiresAt)) return;
    // Expiry is at most 7 days away, well inside setTimeout's ~24.8-day limit.
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, expiresAt - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [expiresAt]);
  if (expiresAt !== null && !(now < expiresAt)) throw staleError();
  return data;
}
