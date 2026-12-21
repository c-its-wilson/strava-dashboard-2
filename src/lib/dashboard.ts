/**
 * Builds everything the dashboard renders from the activities + current
 * filters. Pure and memoisable; kept out of components so it can be tested.
 */
import { addDays, weekStart, type DayKey, type DayRange } from "./dates.ts";
import { toDistance, type UnitSystem } from "./format.ts";
import { distanceMatters, SPORT_GROUPS, type SportGroup } from "./sports.ts";
import {
  comparisonLabel,
  comparisonRange,
  countByGroup,
  cumulativeByYear,
  dailyTotals,
  eddington,
  fastestAround,
  filterActivities,
  periodLabel,
  periodRange,
  punchcard,
  records,
  RUN_TARGETS,
  streaks,
  totals,
  weeklyTotals,
  type Activity,
  type Period,
  type SportFilter,
} from "./stats.ts";

export interface DashboardInput {
  activities: Activity[];
  sport: SportFilter;
  period: Period;
  units: UnitSystem;
  today: DayKey;
}

export function buildDashboard({ activities, sport, period, units, today }: DashboardInput) {
  const firstDay = activities.length ? activities.reduce((min, a) => (a.day < min ? a.day : min), activities[0]!.day) : null;
  const range = periodRange(period, today, firstDay);
  const compRange = comparisonRange(period, today);

  const bySport = filterActivities(activities, sport, null);
  const inPeriod = filterActivities(bySport, "all", range);
  const inComparison = compRange ? filterActivities(bySport, "all", compRange) : null;

  const current = totals(inPeriod);
  const previous = inComparison ? totals(inComparison) : null;

  // Charts never run past today (the current year would otherwise show the
  // rest of the year as empty weeks). Totals still use the full range.
  const chartRange: DayRange = { start: range.start, end: range.end < today ? range.end : today };
  // Heatmap: the period itself, except "all time" shows the last 12 months.
  const heatRange: DayRange = period.kind === "all" ? { start: addDays(today, -364), end: today } : chartRange;
  const daily = dailyTotals(bySport);

  // Weekly chart: same window as the totals, except "all" shows the last 2 years.
  const weeklyRange: DayRange = period.kind === "all" ? { start: addDays(weekStart(today), -103 * 7), end: today } : chartRange;
  const weekly = weeklyTotals(bySport, weeklyRange);
  const weeklyGroups = sport === "all" ? SPORT_GROUPS.filter((g) => weekly.some((w) => w.byGroup[g].movingTime > 0)) : [sport];

  // Eddington needs one distance sport; for "all", use whichever of run/ride
  // has covered more ground.
  const eddingtonGroup = pickEddingtonGroup(activities, sport);
  let edd: { group: SportGroup; value: number; daysToNext: number } | null = null;
  if (eddingtonGroup) {
    const perDay = dailyTotals(filterActivities(activities, eddingtonGroup, null));
    const e = eddington([...perDay.values()].map((d) => toDistance(d.distance, units)));
    edd = { group: eddingtonGroup, ...e };
  }

  const highlightYear = period.kind === "year" ? period.year : Number(today.slice(0, 4));
  const cumulative = distanceMatters(sport)
    ? cumulativeByYear(bySport, today)
        .filter((y) => y.year <= highlightYear)
        .slice(-5)
    : [];

  const showBests = (sport === "all" || sport === "run") && inPeriod.some((a) => a.group === "run");
  const bests = showBests
    ? RUN_TARGETS.map((t) => ({ target: t, top: fastestAround(inPeriod, t.metres, 3) })).filter((b) => b.top.length > 0)
    : [];

  return {
    range,
    periodLabel: periodLabel(period, today),
    comparisonLabel: comparisonLabel(period, today),
    inPeriod,
    current,
    previous,
    countsAllTime: countByGroup(activities),
    countsInPeriod: countByGroup(filterActivities(activities, "all", range)),
    heatRange,
    daily,
    weekly,
    weeklyRange,
    weeklyGroups,
    streaks: streaks(
      bySport.map((a) => a.day),
      today,
    ),
    eddington: edd,
    cumulative,
    highlightYear,
    punchcard: punchcard(inPeriod),
    bests,
    records: records(inPeriod),
    recent: inPeriod.slice(0, 8),
    withRoutes: inPeriod.filter((a) => a.route).slice(0, 12),
  };
}

export type DashboardModel = ReturnType<typeof buildDashboard>;

function pickEddingtonGroup(activities: readonly Activity[], sport: SportFilter): SportGroup | null {
  if (sport === "run" || sport === "ride" || sport === "walk") return sport;
  if (sport !== "all") return null;
  let run = 0;
  let ride = 0;
  for (const a of activities) {
    if (a.group === "run") run += a.distance;
    else if (a.group === "ride") ride += a.distance;
  }
  if (run === 0 && ride === 0) return null;
  return run >= ride ? "run" : "ride";
}
