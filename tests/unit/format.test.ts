import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHours,
  formatPace,
  formatSpeed,
  formatSwimPace,
  paceSeconds,
  toDistance,
} from "../../src/lib/format.ts";

describe("format", () => {
  it("converts distances", () => {
    expect(toDistance(1000, "metric")).toBe(1);
    expect(toDistance(1609.344, "imperial")).toBeCloseTo(1, 10);
    expect(formatDistance(5000, "metric")).toBe("5.00 km");
    expect(formatDistance(21097.5, "metric")).toBe("21.1 km");
    expect(formatDistance(123456, "metric")).toBe("123 km");
    expect(formatDistance(42195, "imperial")).toBe("26.2 mi");
  });

  it("formats elevation", () => {
    expect(formatElevation(1234.4, "metric")).toBe("1,234 m");
    expect(formatElevation(100, "imperial")).toBe("328 ft");
  });

  it("formats durations", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(59.6)).toBe("1:00");
    expect(formatDuration(1171)).toBe("19:31");
    expect(formatDuration(3600)).toBe("1:00:00");
    expect(formatDuration(5185)).toBe("1:26:25");
    expect(formatHours(17_820)).toBe("4h 57m");
    expect(formatHours(1200)).toBe("20m");
  });

  it("formats pace without 60-second rollover bugs", () => {
    // 1000 m in 299.6 s rounds to 300 s -> 5:00, never "4:60"
    expect(formatPace(1000 / 299.6, "metric")).toBe("5:00 /km");
    expect(formatPace(1000 / 330, "metric")).toBe("5:30 /km");
    expect(formatPace(1609.344 / 480, "imperial")).toBe("8:00 /mi");
    expect(formatPace(0, "metric")).toBe("–");
    expect(formatPace(Number.NaN, "metric")).toBe("–");
    expect(paceSeconds(1000 / 300, "metric")).toBeCloseTo(300, 6);
  });

  it("formats swim pace per 100", () => {
    expect(formatSwimPace(100 / 105, "metric")).toBe("1:45 /100m");
    expect(formatSwimPace(0, "metric")).toBe("–");
  });

  it("formats speed", () => {
    expect(formatSpeed(10, "metric")).toBe("36.0 km/h");
    expect(formatSpeed(10, "imperial")).toBe("22.4 mph");
  });

  it("formats Strava local dates without timezone shifts", () => {
    // start_date_local is local wall-clock time; 23:30 must stay on the same day.
    expect(formatDate("2024-03-31T23:30:00")).toBe("31 Mar 2024");
    expect(formatDate("2024-03-31T23:30:00Z")).toBe("31 Mar 2024");
    expect(formatDate("2024-02-29")).toBe("29 Feb 2024");
    expect(formatDate("2024-02-29", true)).toBe("29 Feb");
  });
});
