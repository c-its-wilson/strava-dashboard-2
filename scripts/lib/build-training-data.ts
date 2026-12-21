/**
 * Turn raw Strava API responses into the slim, privacy-filtered training data the
 * site loads. Pure function: no I/O, fully unit tested.
 */
import { createHmac } from "node:crypto";
import { clipZones, decodePolyline, encodePolyline, simplify, type LatLng } from "../../src/lib/polyline.ts";
import { DATA_VERSION, type TrainingData, type TrainingActivity, type TrainingGear } from "../../src/types/training-data.ts";
import type { DetailedAthlete, SummaryActivity, SummaryGear } from "../../src/types/strava.ts";

export interface BuildOptions {
  source: TrainingData["source"];
  generatedAt: Date;
  /** Keep activities with visibility "followers_only". Default false. */
  includeFollowersOnly?: boolean;
  /** Include simplified route shapes. Default true. (Production builds strip them regardless.) */
  includeRoutes?: boolean;
  /**
   * Minimum distance (metres) cut from every route around its start and
   * finish. Default 300; 0 disables. See processRoute for how the zones are
   * placed so the cut edges don't point back at home.
   */
  routeTrimMetres?: number;
  /**
   * Secret that fixes where the privacy zones sit (sync passes the Strava
   * client secret). Same key -> same cut on every rebuild, so repeated
   * training data files can't be compared to narrow the zone down.
   */
  privacyKey?: string;
  /** Douglas-Peucker tolerance in metres. Default 8. */
  routeToleranceMetres?: number;
}

export interface BuildResult {
  trainingData: TrainingData;
  excluded: { private: number; followersOnly: number };
}

export function buildTrainingData(athlete: DetailedAthlete, activities: SummaryActivity[], options: BuildOptions): BuildResult {
  const {
    includeFollowersOnly = false,
    includeRoutes = true,
    routeTrimMetres = 300,
    routeToleranceMetres = 8,
    privacyKey = "",
  } = options;

  const excluded = { private: 0, followersOnly: 0 };
  const kept: TrainingActivity[] = [];
  const published: SummaryActivity[] = [];

  for (const a of activities) {
    // "Only You" activities never go on a public site, whatever the scope.
    if (a.private === true || a.visibility === "only_me") {
      excluded.private++;
      continue;
    }
    if (a.visibility === "followers_only" && !includeFollowersOnly) {
      excluded.followersOnly++;
      continue;
    }
    published.push(a);
    kept.push(
      toTrainingActivity(
        a,
        includeRoutes ? { trimMetres: routeTrimMetres, toleranceMetres: routeToleranceMetres, key: privacyKey } : null,
      ),
    );
  }

  // Newest first, ties broken by id for a stable order.
  kept.sort((x, y) => (x.startLocal < y.startLocal ? 1 : x.startLocal > y.startLocal ? -1 : y.id - x.id));

  const gear: TrainingGear[] = [
    ...(athlete.shoes ?? []).map((g) => toGear(g, "shoe")),
    ...(athlete.bikes ?? []).map((g) => toGear(g, "bike")),
  ];

  return {
    excluded,
    trainingData: {
      version: DATA_VERSION,
      generatedAt: options.generatedAt.toISOString(),
      source: options.source,
      athlete: {
        id: athlete.id,
        firstname: athlete.firstname ?? "",
        lastname: athlete.lastname ?? "",
        bio: blankToNull(athlete.bio),
        city: blankToNull(athlete.city),
        country: blankToNull(athlete.country),
        avatarUrl: avatarUrl(athlete.profile),
        measurementPreference: athlete.measurement_preference === "feet" ? "feet" : "meters",
        memberSince: athlete.created_at ?? null,
        // Only from published activities: a hidden activity's timezone would
        // reveal where the athlete was when they didn't want it shown.
        timezone: latestTimezone(published),
      },
      gear,
      activities: kept,
    },
  };
}

function toTrainingActivity(a: SummaryActivity, route: RouteOptions | null): TrainingActivity {
  return {
    id: a.id,
    name: a.name,
    sportType: a.sport_type || a.type || "Workout",
    startLocal: normaliseLocal(a.start_date_local),
    distance: finiteOr(a.distance, 0),
    movingTime: finiteOr(a.moving_time, 0),
    elapsedTime: finiteOr(a.elapsed_time, 0),
    elevationGain: finiteOr(a.total_elevation_gain, 0),
    averageSpeed: finiteOr(a.average_speed, 0),
    averageHeartrate: a.has_heartrate === false ? null : finiteOrNull(a.average_heartrate),
    kudos: finiteOr(a.kudos_count, 0),
    prCount: finiteOr(a.pr_count, 0),
    workoutType: typeof a.workout_type === "number" ? a.workout_type : null,
    gearId: a.gear_id || null,
    trainer: a.trainer === true,
    commute: a.commute === true,
    manual: a.manual === true,
    deviceName: blankToNull(a.device_name),
    route: route ? processRoute(a.map?.summary_polyline, { ...route, activityId: a.id }) : null,
  };
}

export interface RouteOptions {
  trimMetres: number;
  toleranceMetres: number;
  /** Secret that fixes the zone offset and per-activity radius. */
  key: string;
}

/** Zone centres are moved this far (metres, at most) from the real start/finish. */
export const ZONE_OFFSET_MAX = 200;
/** Extra per-activity radius (metres, 0 to this) on top of trim + offset. */
export const ZONE_RADIUS_JITTER = 200;

/**
 * Decode -> cut privacy zones around start and finish (anywhere in the route)
 * -> simplify each surviving segment -> re-encode. Returns null when nothing
 * meaningful is left.
 *
 * Zone placement, so that published cut points don't reveal home:
 * - Each zone's centre is the start/finish moved by one secret offset
 *   (100-200 m, same bearing for every activity). Cut edges from many
 *   activities therefore circle the offset point, not home.
 * - The radius is trim + ZONE_OFFSET_MAX + a per-activity extra derived from
 *   the key and activity id, so everything within `trim` of the real point is
 *   always removed, and nightly rebuilds produce the identical cut.
 */
export function processRoute(encoded: string | null | undefined, opts: RouteOptions & { activityId: number }): string[] | null {
  if (!encoded) return null;
  const points = decodePolyline(encoded);
  if (points.length < 2) return null;
  const { trimMetres, toleranceMetres, key, activityId } = opts;
  const zones =
    trimMetres > 0
      ? [points[0]!, points[points.length - 1]!].map((p, i) => ({
          centre: offsetPoint(p, zoneOffset(key)),
          radius: trimMetres + ZONE_OFFSET_MAX + unit(key, `radius:${activityId}:${i}`) * ZONE_RADIUS_JITTER,
        }))
      : [];
  const segments = clipZones(points, zones)
    .map((seg) => simplify(seg, toleranceMetres))
    .filter((seg) => seg.length >= 2)
    .map(encodePolyline);
  return segments.length ? segments : null;
}

/** The secret offset (metres east, metres north) applied to every zone centre. */
export function zoneOffset(key: string): { east: number; north: number } {
  const bearing = unit(key, "zone-bearing") * 2 * Math.PI;
  const distance = ZONE_OFFSET_MAX / 2 + unit(key, "zone-distance") * (ZONE_OFFSET_MAX / 2);
  return { east: distance * Math.sin(bearing), north: distance * Math.cos(bearing) };
}

function offsetPoint([lat, lng]: LatLng, { east, north }: { east: number; north: number }): LatLng {
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * Math.cos((lat * Math.PI) / 180);
  return [lat + north / mPerDegLat, lng + east / mPerDegLng];
}

/** Deterministic number in [0, 1) from HMAC-SHA256(key, label). */
function unit(key: string, label: string): number {
  return createHmac("sha256", key).update(label).digest().readUInt32BE(0) / 2 ** 32;
}

/**
 * Strava's start_date_local is local wall-clock time with a bogus "Z".
 * Store it zone-less ("YYYY-MM-DDTHH:MM:SS") so nobody parses it as UTC.
 */
export function normaliseLocal(iso: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/.exec(iso);
  if (!m) throw new Error(`Unexpected start_date_local format: ${iso}`);
  return `${m[1]}T${m[2]}`;
}

/** Strava formats timezones as "(GMT+00:00) Europe/London"; keep the IANA name. */
export function parseTimezone(tz: string | null | undefined): string | null {
  const name = tz?.trim().split(/\s+/).pop();
  if (!name || !/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/.test(name)) return null;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: name });
    return name;
  } catch {
    return null;
  }
}

function latestTimezone(activities: readonly SummaryActivity[]): string | null {
  let latest: SummaryActivity | null = null;
  for (const a of activities) if (a.timezone && (!latest || a.start_date > latest.start_date)) latest = a;
  return parseTimezone(latest?.timezone);
}

function toGear(g: SummaryGear, kind: TrainingGear["kind"]): TrainingGear {
  return {
    id: g.id,
    kind,
    name: g.nickname || g.name,
    distance: finiteOr(g.distance, 0),
    primary: g.primary === true,
    retired: g.retired === true,
  };
}

function avatarUrl(url: string | undefined): string | null {
  // Strava returns a relative placeholder ("avatar/athlete/large.png") when unset.
  return url && /^https:\/\//.test(url) ? url : null;
}

function blankToNull(v: string | null | undefined): string | null {
  const s = v?.trim();
  return s ? s : null;
}

function finiteOr(v: number | null | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function finiteOrNull(v: number | null | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
