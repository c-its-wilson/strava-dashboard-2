/** Pure statistics over activities. No React, fully unit tested. */
import type { TrainingActivity } from "../types/training-data.ts";
import {
  addDays,
  dayKeyOf,
  daysBetween,
  hourOf,
  inRange,
  isLeapYear,
  weekStart,
  weekdayOf,
  yearOf,
  type DayKey,
  type DayRange,
} from "./dates.ts";
import { SPORT_GROUPS, sportGroup, type SportGroup } from "./sports.ts";

export interface Activity extends TrainingActivity {
  group: SportGroup;
  day: DayKey;
  year: number;
}

export function enrich(activities: readonly TrainingActivity[]): Activity[] {
  return activities.map((a) => {
    const day = dayKeyOf(a.startLocal);
    return { ...a, group: sportGroup(a.sportType), day, year: yearOf(day) };
  });
}

/* ------------------------------------------------------------------ periods */

export type Period = { kind: "rolling" } | { kind: "year"; year: number } | { kind: "all" };

export function parsePeriod(value: string | null, availableYears: readonly number[]): Period {
  if (value === "all") return { kind: "all" };
  if (value && /^\d{4}$/.test(value)) {
    const year = Number(value);
    if (availableYears.includes(year)) return { kind: "year", year };
  }
  return { kind: "rolling" };
}

export function periodParam(p: Period): string | null {
  return p.kind === "rolling" ? null : p.kind === "all" ? "all" : String(p.year);
}

export function periodRange(p: Period, today: DayKey, firstDay: DayKey | null): DayRange {
  switch (p.kind) {
    case "rolling":
      return { start: addDays(today, -364), end: today };
    case "year":
      return { start: `${p.year}-01-01`, end: `${p.year}-12-31` };
    case "all":
      return { start: firstDay && firstDay < today ? firstDay : today, end: today };
  }
}

/** The equivalent earlier window, for "vs last year" deltas. */
export function comparisonRange(p: Period, today: DayKey): DayRange | null {
  switch (p.kind) {
    case "rolling":
      return { start: addDays(today, -729), end: addDays(today, -365) };
    case "year": {
      const prev = p.year - 1;
      const currentYear = yearOf(today);
      if (p.year === currentYear) {
        // Year to date vs the same span last year (29 Feb -> 28 Feb).
        let md = today.slice(5);
        if (md === "02-29" && !isLeapYear(prev)) md = "02-28";
        return { start: `${prev}-01-01`, end: `${prev}-${md}` };
      }
      return { start: `${prev}-01-01`, end: `${prev}-12-31` };
    }
    case "all":
      return null;
  }
}

export function periodLabel(p: Period, today: DayKey): string {
  if (p.kind === "rolling") return "Last 12 months";
  if (p.kind === "all") return "All time";
  return p.year === yearOf(today) ? `${p.year} so far` : String(p.year);
}

export function comparisonLabel(p: Period, today: DayKey): string | null {
  if (p.kind === "rolling") return "vs previous 12 months";
  if (p.kind === "all") return null;
  return p.year === yearOf(today) ? `vs ${p.year - 1} to date` : `vs ${p.year - 1}`;
}

/* ---------------------------------------------------------------- filtering */

export type SportFilter = SportGroup | "all";

export function parseSport(value: string | null): SportFilter {
  return value && (SPORT_GROUPS as readonly string[]).includes(value) ? (value as SportGroup) : "all";
}

export function filterActivities(activities: readonly Activity[], sport: SportFilter, range: DayRange | null): Activity[] {
  return activities.filter((a) => (sport === "all" || a.group === sport) && (range === null || inRange(a.day, range)));
}

/* ------------------------------------------------------------------ totals */

export interface Totals {
  count: number;
  distance: number;
  movingTime: number;
  elevation: number;
  activeDays: number;
}

export function totals(activities: readonly Activity[]): Totals {
  const days = new Set<string>();
  let distance = 0;
  let movingTime = 0;
  let elevation = 0;
  for (const a of activities) {
    distance += a.distance;
    movingTime += a.movingTime;
    elevation += a.elevationGain;
    days.add(a.day);
  }
  return { count: activities.length, distance, movingTime, elevation, activeDays: days.size };
}

/** Relative change, or null when there's no baseline. */
export function delta(current: number, previous: number): number | null {
  if (!(previous > 0)) return null;
  return (current - previous) / previous;
}

export function countByGroup(activities: readonly Activity[]): Record<SportGroup, number> {
  const out = Object.fromEntries(SPORT_GROUPS.map((g) => [g, 0])) as Record<SportGroup, number>;
  for (const a of activities) out[a.group]++;
  return out;
}

/* ------------------------------------------------------------------ daily */

export interface DayTotal {
  day: DayKey;
  distance: number;
  movingTime: number;
  count: number;
  /** Groups in order of descending distance/time that day */
  groups: SportGroup[];
}

export function dailyTotals(activities: readonly Activity[]): Map<DayKey, DayTotal> {
  const map = new Map<DayKey, DayTotal & { byGroup: Map<SportGroup, number> }>();
  for (const a of activities) {
    let d = map.get(a.day);
    if (!d) {
      d = { day: a.day, distance: 0, movingTime: 0, count: 0, groups: [], byGroup: new Map() };
      map.set(a.day, d);
    }
    d.distance += a.distance;
    d.movingTime += a.movingTime;
    d.count++;
    d.byGroup.set(a.group, (d.byGroup.get(a.group) ?? 0) + a.movingTime);
  }
  const out = new Map<DayKey, DayTotal>();
  for (const [k, { byGroup, ...rest }] of map) {
    out.set(k, { ...rest, groups: [...byGroup.entries()].sort((x, y) => y[1] - x[1]).map(([g]) => g) });
  }
  return out;
}

/* ------------------------------------------------------------------ weekly */

export interface WeekTotal {
  weekStart: DayKey;
  distance: number;
  movingTime: number;
  count: number;
  byGroup: Record<SportGroup, { distance: number; movingTime: number }>;
}

/** Every Monday-start week overlapping `range`, including empty weeks. */
export function weeklyTotals(activities: readonly Activity[], range: DayRange): WeekTotal[] {
  const first = weekStart(range.start);
  const last = weekStart(range.end);
  const weeks = new Map<DayKey, WeekTotal>();
  for (let w = first; w <= last; w = addDays(w, 7)) {
    weeks.set(w, {
      weekStart: w,
      distance: 0,
      movingTime: 0,
      count: 0,
      byGroup: Object.fromEntries(SPORT_GROUPS.map((g) => [g, { distance: 0, movingTime: 0 }])) as WeekTotal["byGroup"],
    });
  }
  for (const a of activities) {
    if (!inRange(a.day, range)) continue;
    const w = weeks.get(weekStart(a.day));
    if (!w) continue;
    w.distance += a.distance;
    w.movingTime += a.movingTime;
    w.count++;
    w.byGroup[a.group].distance += a.distance;
    w.byGroup[a.group].movingTime += a.movingTime;
  }
  return [...weeks.values()];
}

/* -------------------------------------------------------- cumulative by year */

export interface YearCumulative {
  year: number;
  /**
   * Cumulative metres at the end of each calendar day, indexed on a 366-day
   * leap calendar (index 59 = 29 Feb) so every year lines up by date. In
   * non-leap years the 29 Feb slot just repeats 28 Feb.
   */
  cumulative: number[];
  total: number;
}

/** Index of a date on the 366-day leap calendar (1 Jan = 0, 29 Feb = 59, 31 Dec = 365). */
export function calendarIndex(day: DayKey): number {
  return daysBetween("2000-01-01", `2000-${day.slice(5)}`);
}

/** Label for a calendar index, e.g. 59 -> "2000-02-29" (year is a placeholder). */
export function calendarDay(index: number): DayKey {
  return addDays("2000-01-01", index);
}

/** Running distance total per calendar year. The current year stops at today. */
export function cumulativeByYear(activities: readonly Activity[], today: DayKey): YearCumulative[] {
  const byYear = new Map<number, number[]>();
  for (const a of activities) {
    let arr = byYear.get(a.year);
    if (!arr) {
      arr = new Array<number>(366).fill(0);
      byYear.set(a.year, arr);
    }
    arr[calendarIndex(a.day)]! += a.distance;
  }
  const currentYear = yearOf(today);
  return [...byYear.entries()]
    .sort((x, y) => x[0] - y[0])
    .filter(([year]) => year <= currentYear)
    .map(([year, daily]) => {
      const lastIdx = year === currentYear ? calendarIndex(today) : 365;
      const cumulative: number[] = [];
      let run = 0;
      for (let i = 0; i <= lastIdx; i++) {
        run += daily[i] ?? 0;
        cumulative.push(run);
      }
      return { year, cumulative, total: run };
    });
}

/* ---------------------------------------------------------------- streaks */

export interface Streaks {
  /** Consecutive active days ending today (or yesterday, if today is still empty). */
  currentDays: number;
  longestDays: number;
  longestDaysEnd: DayKey | null;
  /** Consecutive weeks with at least one activity, ending this week (or last). */
  currentWeeks: number;
  longestWeeks: number;
}

export function streaks(activeDays: Iterable<DayKey>, today: DayKey): Streaks {
  const days = [...new Set(activeDays)].filter((d) => d <= today).sort();
  let longestDays = 0;
  let longestDaysEnd: DayKey | null = null;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && daysBetween(days[i - 1]!, days[i]!) === 1 ? run + 1 : 1;
    if (run > longestDays) {
      longestDays = run;
      longestDaysEnd = days[i]!;
    }
  }
  const daySet = new Set(days);
  let cursor = daySet.has(today) ? today : addDays(today, -1);
  let currentDays = 0;
  while (daySet.has(cursor)) {
    currentDays++;
    cursor = addDays(cursor, -1);
  }

  const weeks = [...new Set(days.map(weekStart))].sort();
  let longestWeeks = 0;
  run = 0;
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && daysBetween(weeks[i - 1]!, weeks[i]!) === 7 ? run + 1 : 1;
    longestWeeks = Math.max(longestWeeks, run);
  }
  const weekSet = new Set(weeks);
  let wCursor = weekStart(today);
  if (!weekSet.has(wCursor)) wCursor = addDays(wCursor, -7);
  let currentWeeks = 0;
  while (weekSet.has(wCursor)) {
    currentWeeks++;
    wCursor = addDays(wCursor, -7);
  }
  return { currentDays, longestDays, longestDaysEnd, currentWeeks, longestWeeks };
}

/* --------------------------------------------------------------- eddington */

export interface Eddington {
  /** Largest E such that there are E days with >= E units of distance. */
  value: number;
  /** Additional days of >= (value + 1) units needed to reach value + 1. */
  daysToNext: number;
}

/** `dailyDistances` are per-day totals already converted to km or miles. */
export function eddington(dailyDistances: readonly number[]): Eddington {
  const sorted = [...dailyDistances].sort((a, b) => b - a);
  let e = 0;
  while (e < sorted.length && sorted[e]! >= e + 1) e++;
  const target = e + 1;
  const have = sorted.filter((d) => d >= target).length;
  return { value: e, daysToNext: Math.max(0, target - have) };
}

/* ------------------------------------------------------------ best efforts */

export interface BestEffortTarget {
  key: string;
  label: string;
  metres: number;
}

export const RUN_TARGETS: BestEffortTarget[] = [
  { key: "5k", label: "5K", metres: 5000 },
  { key: "10k", label: "10K", metres: 10000 },
  { key: "half", label: "Half marathon", metres: 21097.5 },
  { key: "marathon", label: "Marathon", metres: 42195 },
];

/**
 * Fastest whole activities whose distance is close to `metres` (GPS distances
 * run slightly long, so the window is -2% / +8%). Ranked by average pace, since
 * summary data has no split times. Not a substitute for Strava's best efforts.
 */
export function fastestAround(activities: readonly Activity[], metres: number, limit = 3): Activity[] {
  const min = metres * 0.98;
  const max = metres * 1.08;
  return activities
    .filter((a) => a.group === "run" && a.distance >= min && a.distance <= max && a.movingTime > 0 && !a.manual)
    .sort((x, y) => x.movingTime / x.distance - y.movingTime / y.distance || x.id - y.id)
    .slice(0, limit);
}

/* ---------------------------------------------------------------- records */

export interface Records {
  longest: Activity | null;
  longestTime: Activity | null;
  biggestClimb: Activity | null;
  mostKudos: Activity | null;
}

export function records(activities: readonly Activity[]): Records {
  const maxBy = (key: (a: Activity) => number) => {
    let best: Activity | null = null;
    for (const a of activities) if (key(a) > 0 && (!best || key(a) > key(best))) best = a;
    return best;
  };
  return {
    longest: maxBy((a) => a.distance),
    longestTime: maxBy((a) => a.movingTime),
    biggestClimb: maxBy((a) => a.elevationGain),
    mostKudos: maxBy((a) => a.kudos),
  };
}

/* -------------------------------------------------------------- histogram */

export interface Bin {
  /** inclusive lower bound (or -Infinity for the underflow bin) */
  from: number;
  /** exclusive upper bound (or Infinity for the overflow bin) */
  to: number;
  count: number;
}

/**
 * Fixed-width bins between min and max, with open-ended first/last bins so no
 * value is silently dropped.
 */
export function histogram(values: readonly number[], min: number, max: number, width: number): Bin[] {
  if (!(width > 0) || !(max > min)) throw new Error("histogram: invalid bounds");
  const n = Math.ceil((max - min) / width - 1e-9);
  const bins: Bin[] = [{ from: Number.NEGATIVE_INFINITY, to: min, count: 0 }];
  for (let i = 0; i < n; i++) bins.push({ from: min + i * width, to: min + (i + 1) * width, count: 0 });
  bins.push({ from: min + n * width, to: Number.POSITIVE_INFINITY, count: 0 });
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    let idx: number;
    if (v < min) idx = 0;
    else if (v >= min + n * width) idx = bins.length - 1;
    else idx = 1 + Math.floor((v - min) / width + 1e-9);
    bins[Math.min(idx, bins.length - 1)]!.count++;
  }
  return bins;
}

/** Drop empty under/overflow bins so charts don't show blank edge columns. */
export function trimEmptyEdges(bins: Bin[]): Bin[] {
  let start = 0;
  let end = bins.length;
  if (bins[0]?.count === 0) start = 1;
  if (bins[bins.length - 1]?.count === 0) end = bins.length - 1;
  return bins.slice(start, end);
}

/* --------------------------------------------------------------- punchcard */

/** counts[weekday 0=Mon][hour 0-23] */
export function punchcard(activities: readonly Activity[]): number[][] {
  const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const a of activities) {
    // Strava reports hidden start times as 00:00:01 - skip those.
    if (a.startLocal.endsWith("T00:00:01")) continue;
    grid[weekdayOf(a.day)]![hourOf(a.startLocal)]!++;
  }
  return grid;
}

/* --------------------------------------------------------------- years */

export function yearsPresent(activities: readonly Activity[]): number[] {
  return [...new Set(activities.map((a) => a.year))].sort((a, b) => b - a);
}
