/** Unit conversion + display formatting. All raw inputs use Strava's SI units:
 * distance metres, time seconds, speed m/s, elevation metres. */

export type UnitSystem = "metric" | "imperial";

const METRES_PER_MILE = 1609.344;
const FEET_PER_METRE = 3.280839895;

export function distanceUnit(units: UnitSystem): "km" | "mi" {
  return units === "metric" ? "km" : "mi";
}

export function elevationUnit(units: UnitSystem): "m" | "ft" {
  return units === "metric" ? "m" : "ft";
}

/** metres -> km or miles (number, unrounded) */
export function toDistance(metres: number, units: UnitSystem): number {
  return units === "metric" ? metres / 1000 : metres / METRES_PER_MILE;
}

export function toElevation(metres: number, units: UnitSystem): number {
  return units === "metric" ? metres : metres * FEET_PER_METRE;
}

const nfCache = new Map<string, Intl.NumberFormat>();
function nf(min: number, max: number): Intl.NumberFormat {
  const key = `${min}:${max}`;
  let f = nfCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat("en-GB", {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    });
    nfCache.set(key, f);
  }
  return f;
}

export function formatNumber(value: number, maxDecimals = 0, minDecimals = 0): string {
  return nf(minDecimals, maxDecimals).format(value);
}

/** e.g. 12.3 km / 7.6 mi. Values >= 100 drop the decimal. */
export function formatDistance(metres: number, units: UnitSystem, withUnit = true): string {
  const v = toDistance(metres, units);
  const decimals = v >= 100 ? 0 : v >= 10 ? 1 : 2;
  const s = formatNumber(v, decimals, decimals);
  return withUnit ? `${s} ${distanceUnit(units)}` : s;
}

export function formatElevation(metres: number, units: UnitSystem, withUnit = true): string {
  const s = formatNumber(Math.round(toElevation(metres, units)));
  return withUnit ? `${s} ${elevationUnit(units)}` : s;
}

/** Seconds -> "h:mm:ss" or "m:ss". Rounds to the nearest second. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Seconds -> "123h 45m" style for large totals. */
export function formatHours(totalSeconds: number): string {
  const mins = Math.round(totalSeconds / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return `${formatNumber(h)}h ${m}m`;
}

/**
 * Speed (m/s) -> pace string "m:ss" per km/mile. Returns "–" for
 * non-positive or non-finite speeds (e.g. a manual activity with no time).
 */
export function formatPace(metresPerSecond: number, units: UnitSystem, withUnit = true): string {
  if (!(metresPerSecond > 0) || !Number.isFinite(metresPerSecond)) return "–";
  const unitMetres = units === "metric" ? 1000 : METRES_PER_MILE;
  const secsPerUnit = Math.round(unitMetres / metresPerSecond);
  const m = Math.floor(secsPerUnit / 60);
  const s = secsPerUnit % 60;
  const out = `${m}:${String(s).padStart(2, "0")}`;
  return withUnit ? `${out} /${distanceUnit(units)}` : out;
}

/** Swim pace: "m:ss /100m" (metric) or "/100yd" (imperial). */
export function formatSwimPace(metresPerSecond: number, units: UnitSystem): string {
  if (!(metresPerSecond > 0) || !Number.isFinite(metresPerSecond)) return "–";
  const per = units === "metric" ? 100 : 91.44;
  const secs = Math.round(per / metresPerSecond);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")} /${units === "metric" ? "100m" : "100yd"}`;
}

/** Pace in seconds per unit distance (for chart scales). */
export function paceSeconds(metresPerSecond: number, units: UnitSystem): number {
  const unitMetres = units === "metric" ? 1000 : METRES_PER_MILE;
  return metresPerSecond > 0 ? unitMetres / metresPerSecond : Number.NaN;
}

/** Speed (m/s) -> "28.4 km/h" / "17.6 mph" */
export function formatSpeed(metresPerSecond: number, units: UnitSystem, withUnit = true): string {
  const v = units === "metric" ? metresPerSecond * 3.6 : metresPerSecond * 2.236936292;
  const s = formatNumber(v, 1, 1);
  return withUnit ? `${s} ${units === "metric" ? "km/h" : "mph"}` : s;
}

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const shortDateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/**
 * Format a Strava `start_date_local` (or a YYYY-MM-DD day key). Strava encodes
 * local wall-clock time with a misleading trailing "Z", so we format in UTC to
 * get the athlete's local date back unchanged.
 */
export function formatDate(localIso: string, short = false): string {
  // Zone-less strings would otherwise be parsed in the VIEWER's timezone.
  const iso =
    localIso.length === 10 ? `${localIso}T00:00:00Z` : /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(localIso) ? localIso : `${localIso}Z`;
  const d = new Date(iso);
  return (short ? shortDateFmt : dateFmt).format(d);
}

const rtf = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });

export function formatRelative(fromIso: string, now: Date = new Date()): string {
  const diffSec = (new Date(fromIso).getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diffSec);
  if (abs < 60) return rtf.format(Math.round(diffSec), "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86_400 * 30) return rtf.format(Math.round(diffSec / 86_400), "day");
  if (abs < 86_400 * 365) return rtf.format(Math.round(diffSec / (86_400 * 30)), "month");
  return rtf.format(Math.round(diffSec / (86_400 * 365)), "year");
}
