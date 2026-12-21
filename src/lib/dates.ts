/**
 * Calendar maths on "YYYY-MM-DD" day keys. Every activity is bucketed by the
 * athlete's LOCAL date (from start_date_local), so all arithmetic here is done
 * in UTC on those wall-clock values to avoid DST/timezone shifts.
 */

export type DayKey = string; // "YYYY-MM-DD"

const DAY_MS = 86_400_000;

export function dayKeyOf(startLocal: string): DayKey {
  return startLocal.slice(0, 10);
}

export function hourOf(startLocal: string): number {
  return Number(startLocal.slice(11, 13));
}

export function toUtcMs(day: DayKey): number {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

export function fromUtcMs(ms: number): DayKey {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(day: DayKey, n: number): DayKey {
  return fromUtcMs(toUtcMs(day) + n * DAY_MS);
}

export function daysBetween(a: DayKey, b: DayKey): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayOf(day: DayKey): number {
  return (new Date(toUtcMs(day)).getUTCDay() + 6) % 7;
}

/** Monday of the ISO week containing `day`. */
export function weekStart(day: DayKey): DayKey {
  return addDays(day, -weekdayOf(day));
}

export function yearOf(day: DayKey): number {
  return Number(day.slice(0, 4));
}

/** 1-based day of year */
export function dayOfYear(day: DayKey): number {
  return daysBetween(`${day.slice(0, 4)}-01-01`, day) + 1;
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/**
 * Today's calendar date in `timeZone` (IANA), falling back to the viewer's
 * own timezone when it's missing or unknown to this browser.
 */
export function todayKey(now: Date = new Date(), timeZone?: string | null): DayKey {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(now);
      const get = (t: string) => parts.find((p) => p.type === t)?.value;
      const y = get("year");
      const m = get("month");
      const d = get("day");
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch {
      /* unknown zone - fall through */
    }
  }
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface DayRange {
  start: DayKey; // inclusive
  end: DayKey; // inclusive
}

export function inRange(day: DayKey, r: DayRange): boolean {
  return day >= r.start && day <= r.end;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthShort(monthIndex: number): string {
  return MONTHS[monthIndex] ?? "";
}

export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
