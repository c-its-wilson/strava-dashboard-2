import { distanceUnit, formatNumber, toDistance, type UnitSystem } from "./format.ts";
import { distanceMatters } from "./sports.ts";
import type { SportFilter, Totals } from "./stats.ts";

/** The headline figure: distance for distance sports, otherwise time. */
export function heroFigure(sport: SportFilter, current: Totals, units: UnitSystem): { value: string; unit: string } {
  if (distanceMatters(sport) && current.distance > 0) {
    const v = toDistance(current.distance, units);
    return { value: formatNumber(v, v < 100 ? 1 : 0), unit: distanceUnit(units) };
  }
  // Round to whole minutes first, so 59m 40s becomes "1 hour", not "60 minutes".
  const mins = Math.round(current.movingTime / 60);
  if (mins < 60) return { value: formatNumber(mins), unit: mins === 1 ? "minute" : "minutes" };
  const hours = current.movingTime / 3600;
  const value = formatNumber(hours, hours < 10 ? 1 : 0);
  return { value, unit: value === "1" ? "hour" : "hours" };
}
