import type { TrainingData } from "../types/training-data.ts";

export interface PublicOptions {
  /** Remove route shapes. */
  routes: boolean;
  /**
   * Remove what identifies the athlete's Strava account: name, photo, athlete
   * id, and real activity ids (they're the activity page URLs). Activities are
   * renumbered so ids stay unique.
   */
  identity: boolean;
}

/**
 * The parts of the training data that may be published. Used by the production build
 * (scripts/lib/publish-training-data.ts) and, as a backstop, by the site itself.
 */
export function toPublicData(s: TrainingData, opts: PublicOptions): TrainingData {
  const count = s.activities.length;
  return {
    ...s,
    athlete: opts.identity ? { ...s.athlete, id: 0, firstname: "", lastname: "", avatarUrl: null } : s.athlete,
    activities: s.activities.map((a, i) => ({
      ...a,
      id: opts.identity ? count - i : a.id,
      route: opts.routes ? null : a.route,
    })),
  };
}
