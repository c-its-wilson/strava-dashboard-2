/** Non-component helpers shared by charts and the dashboard (kept separate for fast refresh). */
import { addDays, type DayKey, type DayRange } from "../lib/dates.ts";
import { distanceUnit, formatDate, formatNumber, toDistance, type UnitSystem } from "../lib/format.ts";
import { decodePolyline } from "../lib/polyline.ts";
import type { SportGroup } from "../lib/sports.ts";
import type { WeekTotal } from "../lib/stats.ts";

export type WeeklyMetric = "distance" | "time";

export function weeklyValue(w: WeekTotal, g: SportGroup, metric: WeeklyMetric, units: UnitSystem): number {
  const v = w.byGroup[g];
  return metric === "distance" ? toDistance(v.distance, units) : v.movingTime / 3600;
}

export function formatWeeklyValue(v: number, metric: WeeklyMetric, units: UnitSystem): string {
  return metric === "distance" ? `${formatNumber(v, 1)} ${distanceUnit(units)}` : `${formatNumber(v, 1)} h`;
}

/** "Week of 6 Jan 2025", noting when the range only covers part of that week. */
export function weekLabel(weekStart: DayKey, range: DayRange): string {
  const weekEnd = addDays(weekStart, 6);
  const from = weekStart < range.start ? range.start : null;
  const to = weekEnd > range.end ? range.end : null;
  const base = `Week of ${formatDate(weekStart)}`;
  if (from && to) return `${base} (${formatDate(from, true)}–${formatDate(to, true)} only)`;
  if (from) return `${base} (from ${formatDate(from, true)})`;
  if (to) return `${base} (to ${formatDate(to, true)})`;
  return base;
}

/** Year lines: the focus year in the accent, last year in secondary ink, older years muted. */
export function yearColor(year: number, highlightYear: number): string {
  if (year === highlightYear) return "var(--heat-4)";
  if (year === highlightYear - 1) return "var(--ink-3)";
  return "var(--series-muted)";
}

/** Format axis ticks with just enough decimals that every label is distinct. */
export function tickFormatter(ticks: readonly number[]): (t: number) => string {
  const step = ticks.length > 1 ? Math.abs(ticks[1]! - ticks[0]!) : 1;
  const decimals = step >= 1 || step === 0 ? 0 : Math.min(3, Math.ceil(-Math.log10(step) - 1e-9));
  return (t) => formatNumber(t, decimals, decimals);
}

export function hourLabel(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}

/**
 * Heat levels: thresholds are quartiles of the non-zero values in view, like a
 * contribution graph.
 */
export function levelThresholds(values: number[]): [number, number, number] {
  const v = values.filter((n) => n > 0).sort((a, b) => a - b);
  if (v.length === 0) return [1, 2, 3];
  const q = (p: number) => v[Math.floor(p * (v.length - 1))]!;
  return [q(0.25), q(0.5), q(0.75)];
}

export function levelOf(value: number, t: [number, number, number]): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0) return 0;
  if (value <= t[0]) return 1;
  if (value <= t[1]) return 2;
  if (value <= t[2]) return 3;
  return 4;
}

/**
 * SVG path for a route outline made of one or more encoded segments.
 * Equirectangular projection around the route's centre keeps the shape true;
 * the result is centred in a `size` square.
 */
export function routePath(segments: readonly string[], size: number, pad: number): string | null {
  const decoded = segments.map(decodePolyline).filter((pts) => pts.length >= 2);
  if (decoded.length === 0) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const pts of decoded) {
    for (const [lat, lng] of pts) {
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
    }
  }
  const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const w = (maxLng - minLng) * kx;
  const h = maxLat - minLat;
  const span = Math.max(w, h) || 1e-9;
  const scale = (size - pad * 2) / span;
  const offX = pad + (size - pad * 2 - w * scale) / 2;
  const offY = pad + (size - pad * 2 - h * scale) / 2;
  return decoded
    .map((pts) =>
      pts
        .map(([lat, lng], i) => {
          const x = offX + (lng - minLng) * kx * scale;
          const y = offY + (maxLat - lat) * scale;
          return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(""),
    )
    .join("");
}
