import { distanceUnit, formatDate, type UnitSystem } from "../lib/format.ts";
import { SPORT_LABEL, type SportGroup } from "../lib/sports.ts";
import type { Streaks as StreakData } from "../lib/stats.ts";

interface Props {
  streaks: StreakData;
  eddington: { group: SportGroup; value: number; daysToNext: number } | null;
  units: UnitSystem;
}

export function Streaks({ streaks, eddington, units }: Props) {
  const unit = distanceUnit(units);
  return (
    <section aria-labelledby="streaks-title" className="card fade-up flex flex-col p-4 sm:p-5">
      <h2 id="streaks-title" className="text-base font-semibold tracking-tight">
        Consistency
      </h2>
      <p className="mt-0.5 text-sm text-ink-2">All time, for the selected sport</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5">
        <Stat label="Current streak" value={plural(streaks.currentDays, "day")} />
        <Stat
          label="Longest streak"
          value={plural(streaks.longestDays, "day")}
          hint={streaks.longestDaysEnd ? `ended ${formatDate(streaks.longestDaysEnd)}` : undefined}
        />
        <Stat label="Active weeks in a row" value={plural(streaks.currentWeeks, "week")} />
        <Stat label="Best run of weeks" value={plural(streaks.longestWeeks, "week")} />
      </dl>
      {eddington ? (
        <div className="mt-5 rounded-2xl bg-surface-2 p-4">
          <p className="eyebrow">{SPORT_LABEL[eddington.group]} Eddington number</p>
          <p className="mt-1 text-4xl font-semibold tracking-tight">{eddington.value}</p>
          <p className="mt-1 text-sm text-ink-2">
            {plural(eddington.value, "day")} of at least {eddington.value} {unit}.{" "}
            {eddington.daysToNext > 0
              ? `${plural(eddington.daysToNext, "more day")} of ${eddington.value + 1}+ ${unit} to reach ${eddington.value + 1}.`
              : null}
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-2xl font-semibold tracking-tight">{value}</dd>
      {hint ? <dd className="text-xs text-ink-3">{hint}</dd> : null}
    </div>
  );
}

function plural(n: number, word: string): string {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}
