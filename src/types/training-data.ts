/**
 * The JSON file the site loads (public/data/training-data.json). Produced by
 * scripts/sync.ts from either the Strava API or the mock Strava server.
 * Deliberately slim: only fields the UI uses, no start/end coordinates.
 */

export const DATA_VERSION = 2;
export const DATA_FILENAME = "training-data.json";

export interface TrainingData {
  version: typeof DATA_VERSION;
  /** ISO-8601 UTC timestamp of the sync */
  generatedAt: string;
  source: "strava" | "mock";
  athlete: TrainingAthlete;
  gear: TrainingGear[];
  /** Newest first */
  activities: TrainingActivity[];
}

export interface TrainingAthlete {
  id: number;
  firstname: string;
  lastname: string;
  bio: string | null;
  city: string | null;
  country: string | null;
  /** 124x124 avatar URL, or null when unset/default */
  avatarUrl: string | null;
  measurementPreference: "feet" | "meters";
  memberSince: string | null;
  /**
   * IANA timezone of the athlete's most recent activity (e.g. "Europe/London").
   * "Today" is computed in this zone so every visitor sees the same numbers.
   */
  timezone: string | null;
}

export interface TrainingGear {
  id: string;
  kind: "shoe" | "bike";
  name: string;
  /** metres */
  distance: number;
  primary: boolean;
  retired: boolean;
}

export interface TrainingActivity {
  id: number;
  name: string;
  sportType: string;
  /**
   * Local wall-clock start "YYYY-MM-DDTHH:MM:SS" (no zone). All calendar
   * maths (day, week, hour-of-day) uses this.
   */
  startLocal: string;
  /** metres */
  distance: number;
  /** seconds */
  movingTime: number;
  /** seconds */
  elapsedTime: number;
  /** metres */
  elevationGain: number;
  /** m/s */
  averageSpeed: number;
  averageHeartrate: number | null;
  kudos: number;
  prCount: number;
  /** Strava workout_type: 1 = run race, 11 = ride race (community documented) */
  workoutType: number | null;
  gearId: string | null;
  trainer: boolean;
  commute: boolean;
  manual: boolean;
  deviceName: string | null;
  /**
   * Route shape as encoded polyline segments (split where privacy zones were
   * cut out). Simplified; null when unavailable or disabled.
   */
  route: string[] | null;
}
