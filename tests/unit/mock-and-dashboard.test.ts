import { describe, expect, it } from "vitest";
import { buildTrainingData } from "../../scripts/lib/build-training-data.ts";
import { generateMockData } from "../../scripts/mock/generate.ts";
import { buildDashboard } from "../../src/lib/dashboard.ts";
import { SPORT_GROUPS } from "../../src/lib/sports.ts";
import { enrich, yearsPresent, type Period, type SportFilter } from "../../src/lib/stats.ts";

const END = new Date("2025-06-15T08:00:00Z");

describe("mock data generator", () => {
  it("is deterministic for a seed and day", () => {
    const a = generateMockData({ endDate: END });
    const b = generateMockData({ endDate: END });
    expect(a).toEqual(b);
  });

  it("never produces activities in the future", () => {
    const { activities } = generateMockData({ endDate: END });
    expect(activities.every((x) => Date.parse(x.start_date) <= END.getTime())).toBe(true);
  });

  it("is sorted newest first with unique ids", () => {
    const { activities } = generateMockData({ endDate: END });
    for (let i = 1; i < activities.length; i++) expect(activities[i - 1]!.start_date >= activities[i]!.start_date).toBe(true);
    expect(new Set(activities.map((x) => x.id)).size).toBe(activities.length);
  });

  it("keeps gear distance consistent with activities", () => {
    const { athlete, activities } = generateMockData({ endDate: END });
    for (const g of [...athlete.shoes!, ...athlete.bikes!]) {
      const sum = activities.filter((x) => x.gear_id === g.id).reduce((s, x) => s + x.distance, 0);
      expect(g.distance).toBeCloseTo(sum, 0);
    }
  });
});

describe("dashboard model", () => {
  const data = generateMockData({ endDate: END });
  const { trainingData } = buildTrainingData(data.athlete, data.activities, { source: "mock", generatedAt: END });
  const activities = enrich(trainingData.activities);
  const years = yearsPresent(activities);
  const today = "2025-06-15";
  const periods: Period[] = [{ kind: "rolling" }, { kind: "all" }, ...years.map((year) => ({ kind: "year" as const, year }))];
  const sports: SportFilter[] = ["all", ...SPORT_GROUPS];

  it.each(sports.flatMap((sport) => periods.map((period) => [sport, period] as const)))("builds for %s / %o", (sport, period) => {
    for (const units of ["metric", "imperial"] as const) {
      const m = buildDashboard({ activities, sport, period, units, today });
      // Totals agree with the filtered list the charts use.
      expect(m.current.count).toBe(m.inPeriod.length);
      const weeklySum = m.weekly.reduce((s, w) => s + w.count, 0);
      if (period.kind !== "all") expect(weeklySum).toBe(m.inPeriod.length);
      expect(m.inPeriod.every((a) => sport === "all" || a.group === sport)).toBe(true);
      expect(m.inPeriod.every((a) => a.day >= m.range.start && a.day <= m.range.end)).toBe(true);
      expect(m.recent.length).toBeLessThanOrEqual(8);
      expect(m.withRoutes.every((a) => a.route)).toBe(true);
    }
  });

  it("never charts weeks after today in the current year", () => {
    const m = buildDashboard({ activities, sport: "all", period: { kind: "year", year: 2025 }, units: "metric", today });
    expect(m.weeklyRange.end).toBe(today);
    expect(m.weekly.every((w) => w.weekStart <= today)).toBe(true);
    expect(m.range.end).toBe("2025-12-31"); // totals keep the full year
  });

  it("works with no activities at all", () => {
    const m = buildDashboard({ activities: [], sport: "all", period: { kind: "rolling" }, units: "metric", today });
    expect(m.current.count).toBe(0);
    expect(m.eddington).toBeNull();
    expect(m.cumulative).toEqual([]);
  });
});
