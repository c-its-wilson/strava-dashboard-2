import { useState } from "react";
import { ChartCard, SegmentedToggle } from "../charts/ChartCard.tsx";
import { Histogram } from "../charts/Histogram.tsx";
import { distanceUnit, formatDuration, formatNumber, paceSeconds, toDistance, type UnitSystem } from "../lib/format.ts";
import { sportColorVar, type SportGroup } from "../lib/sports.ts";
import { histogram, trimEmptyEdges, type Activity, type Bin, type SportFilter } from "../lib/stats.ts";

type Metric = "distance" | "duration" | "pace";

interface Props {
  activities: Activity[];
  sport: SportFilter;
  units: UnitSystem;
  periodLabel: string;
}

const NICE_STEPS = [0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100];

/** Smallest "nice" bin width giving at most `maxBins` bins over [lo, hi]. */
function niceWidth(lo: number, hi: number, maxBins: number): number {
  const span = Math.max(hi - lo, 1e-9);
  return NICE_STEPS.find((s) => span / s <= maxBins) ?? NICE_STEPS[NICE_STEPS.length - 1]!;
}

function quantile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))]!;
}

interface Spec {
  bins: Bin[];
  rangeLabel: (b: Bin) => string;
  tickLabel: (b: Bin) => string;
  caption: string;
}

function buildSpec(metric: Metric, acts: Activity[], units: UnitSystem): Spec | null {
  const du = distanceUnit(units);
  if (metric === "distance") {
    const vals = acts.filter((a) => a.distance > 0).map((a) => toDistance(a.distance, units));
    if (vals.length < 3) return null;
    const s = [...vals].sort((a, b) => a - b);
    // Bin up to the 90th percentile; the long tail goes into one "N+" bin.
    const w = niceWidth(0, quantile(s, 0.9), 16);
    const max = Math.max(w, Math.ceil(quantile(s, 0.9) / w) * w);
    const fmt = (v: number) => formatNumber(v, w < 1 ? 2 : w < 5 ? 1 : 0);
    return {
      bins: trimEmptyEdges(histogram(vals, 0, max, w)),
      rangeLabel: (b) => (Number.isFinite(b.to) ? `${fmt(b.from)}–${fmt(b.to)} ${du}` : `${fmt(b.from)}+ ${du}`),
      tickLabel: (b) => fmt(b.from),
      caption: `Distance (${du})`,
    };
  }
  if (metric === "duration") {
    const vals = acts.filter((a) => a.movingTime > 0).map((a) => a.movingTime / 60);
    if (vals.length < 3) return null;
    const s = [...vals].sort((a, b) => a - b);
    const w = [5, 10, 15, 30, 60].find((m) => quantile(s, 0.95) / m <= 16) ?? 60;
    const max = Math.max(w, Math.ceil(quantile(s, 0.95) / w) * w);
    const hm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m}m`);
    return {
      bins: trimEmptyEdges(histogram(vals, 0, max, w)),
      rangeLabel: (b) => (Number.isFinite(b.to) ? `${hm(b.from)}–${hm(b.to)}` : `${hm(b.from)}+`),
      tickLabel: (b) => hm(b.from),
      caption: "Moving time",
    };
  }
  // Pace (runs only), seconds per km/mile.
  const vals = acts
    .filter((a) => a.group === "run" && a.averageSpeed > 0 && a.distance >= 1000)
    .map((a) => paceSeconds(a.averageSpeed, units));
  if (vals.length < 3) return null;
  const s = [...vals].sort((a, b) => a - b);
  const w = 15;
  const lo = Math.floor(quantile(s, 0.02) / w) * w;
  const hi = Math.max(lo + w, Math.ceil(quantile(s, 0.98) / w) * w);
  const fmt = (sec: number) => formatDuration(sec);
  return {
    bins: trimEmptyEdges(histogram(vals, lo, hi, w)),
    rangeLabel: (b) =>
      !Number.isFinite(b.from)
        ? `faster than ${fmt(b.to)} /${du}`
        : !Number.isFinite(b.to)
          ? `${fmt(b.from)} /${du} or slower`
          : `${fmt(b.from)}–${fmt(b.to)} /${du}`,
    tickLabel: (b) => (Number.isFinite(b.from) ? fmt(b.from) : `<${fmt(b.to)}`),
    caption: `Pace (min /${du})`,
  };
}

export function Distribution({ activities, sport, units, periodLabel }: Props) {
  const paceAvailable = (sport === "all" || sport === "run") && activities.some((a) => a.group === "run");
  // Distance mixes badly across sports (a 100 km ride vs a 5 km run), so
  // "All" starts on time; a specific sport starts on distance.
  const [chosen, setChosen] = useState<Metric | null>(null);
  const distanceAvailable = sport !== "other" && activities.filter((a) => a.distance > 0).length >= 3;
  const preferred: Metric = chosen ?? (sport === "all" || !distanceAvailable ? "duration" : "distance");
  const metric: Metric =
    (preferred === "pace" && !paceAvailable) || (preferred === "distance" && !distanceAvailable) ? "duration" : preferred;
  const source = metric === "pace" ? activities.filter((a) => a.group === "run") : activities;
  const spec = buildSpec(metric, source, units);
  const colorGroup: SportGroup = metric === "pace" ? "run" : sport === "all" ? "run" : sport;
  const color = sport === "all" && metric !== "pace" ? "var(--ink-3)" : sportColorVar(colorGroup);
  const noun: [string, string] = metric === "pace" ? ["run", "runs"] : ["activity", "activities"];

  const options: Array<{ value: Metric; label: string }> = [];
  if (distanceAvailable) options.push({ value: "distance", label: "Distance" });
  options.push({ value: "duration", label: "Time" });
  if (paceAvailable) options.push({ value: "pace", label: "Pace" });

  return (
    <ChartCard
      title="Distribution"
      subtitle={`${metric === "pace" ? "Run pace" : (spec?.caption ?? "Activities")} · ${periodLabel}`}
      actions={<SegmentedToggle label="Distribution metric" value={metric} onChange={setChosen} options={options} />}
      table={
        spec
          ? {
              caption: `Activities by ${spec.caption.toLowerCase()}`,
              columns: [spec.caption, "Count"],
              numeric: [1],
              rows: spec.bins.map((b) => [spec.rangeLabel(b), b.count]),
            }
          : undefined
      }
    >
      {spec ? (
        <Histogram
          bins={spec.bins}
          rangeLabel={spec.rangeLabel}
          tickLabel={spec.tickLabel}
          color={color}
          noun={noun}
          label={`Histogram of ${spec.caption.toLowerCase()}`}
        />
      ) : (
        <p className="py-10 text-center text-sm text-ink-3">Not enough activities to chart.</p>
      )}
    </ChartCard>
  );
}
