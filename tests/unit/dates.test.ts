import { describe, expect, it } from "vitest";
import { addDays, dayKeyOf, dayOfYear, daysBetween, hourOf, todayKey, weekStart, weekdayOf } from "../../src/lib/dates.ts";

describe("dates", () => {
  it("extracts the local day and hour from start_date_local", () => {
    expect(dayKeyOf("2024-07-02T06:45:10")).toBe("2024-07-02");
    expect(hourOf("2024-07-02T06:45:10")).toBe(6);
  });

  it("adds days across month, year and DST boundaries", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2023-02-28", 1)).toBe("2023-03-01");
    expect(addDays("2024-12-31", 1)).toBe("2025-01-01");
    expect(addDays("2024-03-30", 2)).toBe("2024-04-01"); // UK clocks change 31 Mar
    expect(addDays("2024-10-26", 2)).toBe("2024-10-28");
    expect(daysBetween("2024-01-01", "2025-01-01")).toBe(366);
  });

  it("uses Monday-start weeks", () => {
    expect(weekdayOf("2024-07-01")).toBe(0); // Monday
    expect(weekdayOf("2024-07-07")).toBe(6); // Sunday
    expect(weekStart("2024-07-07")).toBe("2024-07-01");
    expect(weekStart("2024-07-01")).toBe("2024-07-01");
    expect(weekStart("2025-01-01")).toBe("2024-12-30");
  });

  it("computes day of year", () => {
    expect(dayOfYear("2024-01-01")).toBe(1);
    expect(dayOfYear("2024-12-31")).toBe(366);
    expect(dayOfYear("2023-12-31")).toBe(365);
  });

  it("uses the viewer's local calendar date for today", () => {
    expect(todayKey(new Date(2024, 0, 5, 23, 59))).toBe("2024-01-05");
  });

  it("computes today in the athlete's timezone when given one", () => {
    const now = new Date("2026-12-17T21:00:00Z");
    expect(todayKey(now, "Australia/Sydney")).toBe("2026-12-18");
    expect(todayKey(now, "America/Los_Angeles")).toBe("2026-12-17");
    expect(todayKey(now, "Europe/London")).toBe("2026-12-17");
    // Unknown zones fall back to the viewer's clock rather than throwing.
    expect(todayKey(now, "Not/AZone")).toBe(todayKey(now));
  });
});
