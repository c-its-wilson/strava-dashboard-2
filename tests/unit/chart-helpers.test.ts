import { describe, expect, it } from "vitest";
import { levelOf, levelThresholds, routePath, tickFormatter, weekLabel } from "../../src/charts/helpers.ts";
import { encodePolyline } from "../../src/lib/polyline.ts";

describe("chart helpers", () => {
  it("gives every tick a distinct label", () => {
    for (const ticks of [
      [0, 0.2, 0.4, 0.6, 0.8, 1],
      [0, 0.5, 1, 1.5, 2],
      [0, 0.05, 0.1],
      [0, 50, 100],
      [0, 1000, 2000],
    ]) {
      const fmt = tickFormatter(ticks);
      const labels = ticks.map(fmt);
      expect(new Set(labels).size).toBe(labels.length);
    }
    expect(tickFormatter([0, 1000, 2000])(2000)).toBe("2,000");
    expect(tickFormatter([0, 0.5, 1])(0.5)).toBe("0.5");
  });

  it("labels partial weeks at the edges of a range", () => {
    const range = { start: "2025-01-08", end: "2025-01-15" };
    expect(weekLabel("2025-01-06", range)).toBe("Week of 6 Jan 2025 (from 8 Jan)");
    expect(weekLabel("2025-01-13", range)).toBe("Week of 13 Jan 2025 (to 15 Jan)");
    expect(weekLabel("2025-01-13", { start: "2025-01-01", end: "2025-01-31" })).toBe("Week of 13 Jan 2025");
    expect(weekLabel("2025-01-06", { start: "2025-01-07", end: "2025-01-09" })).toBe("Week of 6 Jan 2025 (7 Jan–9 Jan only)");
  });

  it("computes heat levels from quartiles", () => {
    const t = levelThresholds([0, 10, 20, 30, 40]);
    expect(levelOf(0, t)).toBe(0);
    expect(levelOf(10, t)).toBe(1);
    expect(levelOf(40, t)).toBe(4);
    expect(levelThresholds([0, 0])).toEqual([1, 2, 3]);
  });

  it("draws multi-segment routes as separate subpaths inside the box", () => {
    const a = encodePolyline([
      [53, -2],
      [53.01, -2],
    ]);
    const b = encodePolyline([
      [53.02, -2.01],
      [53.03, -2.02],
    ]);
    const d = routePath([a, b], 100, 4)!;
    expect(d.match(/M/g)).toHaveLength(2);
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    expect(nums.every((n) => n >= 4 - 1e-9 && n <= 96 + 1e-9)).toBe(true);
    expect(routePath([], 100, 4)).toBeNull();
  });
});
