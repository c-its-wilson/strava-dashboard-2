import { describe, expect, it } from "vitest";
import {
  calendarDay,
  calendarIndex,
  comparisonRange,
  cumulativeByYear,
  dailyTotals,
  delta,
  eddington,
  enrich,
  fastestAround,
  filterActivities,
  histogram,
  parsePeriod,
  parseSport,
  periodRange,
  punchcard,
  records,
  streaks,
  totals,
  trimEmptyEdges,
  weeklyTotals,
} from "../../src/lib/stats.ts";
import type { TrainingActivity } from "../../src/types/training-data.ts";

let nextId = 1;
function act(partial: Partial<TrainingActivity> & { startLocal: string }): TrainingActivity {
  return {
    id: nextId++,
    name: "Test",
    sportType: "Run",
    distance: 5000,
    movingTime: 1500,
    elapsedTime: 1550,
    elevationGain: 20,
    averageSpeed: 5000 / 1500,
    averageHeartrate: null,
    kudos: 0,
    prCount: 0,
    workoutType: 0,
    gearId: null,
    trainer: false,
    commute: false,
    manual: false,
    deviceName: null,
    route: null,
    ...partial,
  };
}

describe("periods", () => {
  it("parses period params defensively", () => {
    expect(parsePeriod(null, [2024])).toEqual({ kind: "rolling" });
    expect(parsePeriod("all", [2024])).toEqual({ kind: "all" });
    expect(parsePeriod("2024", [2024])).toEqual({ kind: "year", year: 2024 });
    expect(parsePeriod("1999", [2024])).toEqual({ kind: "rolling" });
    expect(parsePeriod("<script>", [2024])).toEqual({ kind: "rolling" });
    expect(parseSport("ride")).toBe("ride");
    expect(parseSport("bogus")).toBe("all");
  });

  it("builds 365-day rolling ranges and year-to-date comparisons", () => {
    expect(periodRange({ kind: "rolling" }, "2025-06-15", null)).toEqual({ start: "2024-06-16", end: "2025-06-15" });
    expect(comparisonRange({ kind: "rolling" }, "2025-06-15")).toEqual({ start: "2023-06-17", end: "2024-06-15" });
    expect(comparisonRange({ kind: "year", year: 2025 }, "2025-06-15")).toEqual({ start: "2024-01-01", end: "2024-06-15" });
    expect(comparisonRange({ kind: "year", year: 2023 }, "2025-06-15")).toEqual({ start: "2022-01-01", end: "2022-12-31" });
    expect(comparisonRange({ kind: "all" }, "2025-06-15")).toBeNull();
  });

  it("maps 29 Feb to 28 Feb when the previous year isn't a leap year", () => {
    expect(comparisonRange({ kind: "year", year: 2024 }, "2024-02-29")).toEqual({ start: "2023-01-01", end: "2023-02-28" });
  });

  it("all-time range starts at the first activity", () => {
    expect(periodRange({ kind: "all" }, "2025-06-15", "2021-03-02")).toEqual({ start: "2021-03-02", end: "2025-06-15" });
  });
});

describe("aggregates", () => {
  const acts = enrich([
    act({ startLocal: "2025-01-06T07:00:00", distance: 10000 }),
    act({ startLocal: "2025-01-06T18:00:00", sportType: "Ride", distance: 30000, movingTime: 3600 }),
    act({ startLocal: "2025-01-08T07:00:00", sportType: "WeightTraining", distance: 0, movingTime: 2700, averageSpeed: 0 }),
  ]);

  it("totals and active days", () => {
    expect(totals(acts)).toEqual({ count: 3, distance: 40000, movingTime: 7800, elevation: 60, activeDays: 2 });
    expect(filterActivities(acts, "ride", null)).toHaveLength(1);
    expect(filterActivities(acts, "all", { start: "2025-01-07", end: "2025-01-31" })).toHaveLength(1);
  });

  it("delta handles a zero baseline", () => {
    expect(delta(10, 0)).toBeNull();
    expect(delta(15, 10)).toBeCloseTo(0.5);
  });

  it("groups daily totals and orders sports by time", () => {
    const d = dailyTotals(acts).get("2025-01-06")!;
    expect(d.count).toBe(2);
    expect(d.groups).toEqual(["ride", "run"]);
  });

  it("weekly totals include empty weeks and split by sport", () => {
    const weeks = weeklyTotals(acts, { start: "2025-01-01", end: "2025-01-20" });
    expect(weeks.map((w) => w.weekStart)).toEqual(["2024-12-30", "2025-01-06", "2025-01-13", "2025-01-20"]);
    expect(weeks[1]!.byGroup.run.distance).toBe(10000);
    expect(weeks[1]!.byGroup.ride.distance).toBe(30000);
    expect(weeks[1]!.byGroup.other.movingTime).toBe(2700);
    expect(weeks[0]!.count).toBe(0);
  });

  it("weekly totals ignore activities outside the range even within a partial week", () => {
    const weeks = weeklyTotals(acts, { start: "2025-01-07", end: "2025-01-12" });
    expect(weeks).toHaveLength(1);
    expect(weeks[0]!.count).toBe(1);
  });

  it("cumulative distance stops at today in the current year", () => {
    const years = cumulativeByYear(acts, "2025-01-10");
    expect(years).toHaveLength(1);
    expect(years[0]!.cumulative).toHaveLength(10);
    expect(years[0]!.cumulative[4]).toBe(0);
    expect(years[0]!.cumulative[5]).toBe(40000);
    expect(years[0]!.total).toBe(40000);
  });

  it("records ignore zero values", () => {
    const r = records(acts);
    expect(r.longest?.distance).toBe(30000);
    expect(r.mostKudos).toBeNull();
  });
});

describe("streaks", () => {
  it("counts current streak through yesterday when today is empty", () => {
    const s = streaks(["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-05", "2025-01-06"], "2025-01-07");
    expect(s.currentDays).toBe(2);
    expect(s.longestDays).toBe(3);
    expect(s.longestDaysEnd).toBe("2025-01-03");
  });

  it("is zero when the last activity was two days ago", () => {
    expect(streaks(["2025-01-01"], "2025-01-03").currentDays).toBe(0);
  });

  it("counts week streaks across a year boundary", () => {
    const s = streaks(["2024-12-23", "2024-12-31", "2025-01-08"], "2025-01-09");
    expect(s.currentWeeks).toBe(3);
    expect(s.longestWeeks).toBe(3);
  });

  it("handles no activity", () => {
    expect(streaks([], "2025-01-01")).toEqual({
      currentDays: 0,
      longestDays: 0,
      longestDaysEnd: null,
      currentWeeks: 0,
      longestWeeks: 0,
    });
  });
});

describe("eddington", () => {
  it("matches the definition", () => {
    expect(eddington([])).toEqual({ value: 0, daysToNext: 1 });
    expect(eddington([5, 4, 3, 2, 1])).toEqual({ value: 3, daysToNext: 2 });
    // E=3: three days >= 3; to reach 4 we need four days >= 4 and have two.
    expect(eddington([10, 10, 3, 1]).value).toBe(3);
    expect(eddington([10, 10, 3, 1]).daysToNext).toBe(2);
    expect(eddington([0.5]).value).toBe(0);
  });
});

describe("fastest around a distance", () => {
  it("ranks by pace within the distance window and excludes manual entries", () => {
    const acts = enrich([
      act({ startLocal: "2025-01-01T09:00:00", distance: 5050, movingTime: 1200 }),
      act({ startLocal: "2025-01-02T09:00:00", distance: 5000, movingTime: 1150, manual: true }),
      act({ startLocal: "2025-01-03T09:00:00", distance: 5300, movingTime: 1250 }),
      act({ startLocal: "2025-01-04T09:00:00", distance: 5600, movingTime: 1000 }), // too long
      act({ startLocal: "2025-01-05T09:00:00", distance: 4800, movingTime: 900 }), // too short
      act({ startLocal: "2025-01-06T09:00:00", distance: 5000, movingTime: 1000, sportType: "Ride" }),
    ]);
    const top = fastestAround(acts, 5000);
    expect(top.map((a) => a.distance)).toEqual([5300, 5050]);
  });
});

describe("histogram", () => {
  it("never drops values: under/overflow bins catch the tails", () => {
    const bins = histogram([-1, 0, 0.5, 1, 9.99, 10, 50], 0, 10, 1);
    expect(bins).toHaveLength(12);
    expect(bins.reduce((s, b) => s + b.count, 0)).toBe(7);
    expect(bins[0]!.count).toBe(1); // -1
    expect(bins[1]!.count).toBe(2); // 0, 0.5
    expect(bins[2]!.count).toBe(1); // 1
    expect(bins[10]!.count).toBe(1); // 9.99
    expect(bins[11]!.count).toBe(2); // 10, 50
  });

  it("is robust to floating point bin edges", () => {
    const bins = histogram([0.3, 0.6, 0.9], 0, 0.9, 0.3);
    expect(bins.map((b) => b.count)).toEqual([0, 0, 1, 1, 1]);
  });

  it("trims empty edge bins only", () => {
    const bins = histogram([1], 0, 3, 1);
    expect(trimEmptyEdges(bins).map((b) => b.count)).toEqual([0, 1, 0]);
  });

  it("rejects invalid bounds", () => {
    expect(() => histogram([1], 5, 5, 1)).toThrow();
  });
});

describe("punchcard", () => {
  it("buckets by local weekday/hour and skips hidden start times", () => {
    const grid = punchcard(
      enrich([
        act({ startLocal: "2025-01-06T07:15:00" }), // Monday 07
        act({ startLocal: "2025-01-12T23:59:00" }), // Sunday 23
        act({ startLocal: "2025-01-07T00:00:01" }), // hidden start time
      ]),
    );
    expect(grid[0]![7]).toBe(1);
    expect(grid[6]![23]).toBe(1);
    expect(grid.flat().reduce((a, b) => a + b, 0)).toBe(2);
  });
});

describe("year-on-year calendar alignment", () => {
  it("lines leap and non-leap years up by calendar date", () => {
    const acts = enrich([
      act({ startLocal: "2024-03-01T09:00:00", distance: 1000 }), // leap year
      act({ startLocal: "2025-03-01T09:00:00", distance: 1000 }),
    ]);
    const [y2024, y2025] = cumulativeByYear(acts, "2025-12-31");
    expect(calendarIndex("2024-03-01")).toBe(60);
    expect(calendarIndex("2025-03-01")).toBe(60);
    expect(calendarIndex("2025-12-31")).toBe(365);
    // Both years reach 1 km on 1 Mar (index 60), not before.
    expect(y2024!.cumulative[59]).toBe(0);
    expect(y2024!.cumulative[60]).toBe(1000);
    expect(y2025!.cumulative[59]).toBe(0);
    expect(y2025!.cumulative[60]).toBe(1000);
    expect(y2025!.cumulative).toHaveLength(366);
    expect(calendarDay(59)).toBe("2000-02-29");
  });

  it("stops the current year at today's calendar index", () => {
    const acts = enrich([act({ startLocal: "2025-03-01T09:00:00" })]);
    expect(cumulativeByYear(acts, "2025-03-02")[0]!.cumulative).toHaveLength(62);
  });
});
