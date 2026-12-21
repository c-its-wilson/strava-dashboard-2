import { siteConfig } from "../site.config.ts";
import type { TrainingData } from "../types/training-data.ts";

/**
 * Strava link-back URLs. None for mock data (no real Strava pages), and none
 * outside the dev server: production builds renumber activity ids, and links
 * would identify the account (see siteConfig.showIdentity).
 */
export function activityUrl(id: number, source: TrainingData["source"]): string | null {
  return source === "strava" && siteConfig.showIdentity ? `https://www.strava.com/activities/${id}` : null;
}

export function athleteUrl(id: number, source: TrainingData["source"]): string | null {
  return source === "strava" && siteConfig.showIdentity ? `https://www.strava.com/athletes/${id}` : null;
}
