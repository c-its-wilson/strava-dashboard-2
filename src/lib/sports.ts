/**
 * Strava has ~57 sport types; the dashboard groups them into five families.
 * The group order is also the fixed categorical colour order (slots 1-5 of a
 * CVD-validated palette - see src/index.css), so colour follows the sport.
 */
export const SPORT_GROUPS = ["run", "ride", "walk", "swim", "other"] as const;
export type SportGroup = (typeof SPORT_GROUPS)[number];

export const SPORT_LABEL: Record<SportGroup, string> = {
  run: "Run",
  ride: "Ride",
  walk: "Walk & Hike",
  swim: "Swim",
  other: "Other",
};

const BY_TYPE: Record<string, SportGroup> = {
  Run: "run",
  TrailRun: "run",
  VirtualRun: "run",
  Ride: "ride",
  GravelRide: "ride",
  MountainBikeRide: "ride",
  EBikeRide: "ride",
  EMountainBikeRide: "ride",
  VirtualRide: "ride",
  Velomobile: "ride",
  Handcycle: "ride",
  Walk: "walk",
  Hike: "walk",
  Swim: "swim",
};

export function sportGroup(sportType: string): SportGroup {
  return BY_TYPE[sportType] ?? "other";
}

/** CSS custom property holding the group's series colour. */
export function sportColorVar(group: SportGroup): string {
  return `var(--series-${group})`;
}

/** "TrailRun" -> "Trail Run", "EBikeRide" -> "E-Bike Ride" */
export function sportTypeLabel(sportType: string): string {
  const special: Record<string, string> = {
    EBikeRide: "E-Bike Ride",
    EMountainBikeRide: "E-Mountain Bike Ride",
    HighIntensityIntervalTraining: "HIIT",
    WeightTraining: "Weight Training",
    StandUpPaddling: "Stand Up Paddling",
  };
  return special[sportType] ?? sportType.replace(/([a-z])([A-Z])/g, "$1 $2");
}

/** Groups where distance is the natural headline metric. */
export function distanceMatters(group: SportGroup | "all"): boolean {
  return group !== "other";
}
