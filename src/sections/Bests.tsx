import { ChartCard } from "../charts/ChartCard.tsx";
import { TrophyIcon } from "../components/Icons.tsx";
import { ViewOnStrava } from "../components/ViewOnStrava.tsx";
import { formatDate, formatDistance, formatDuration, formatPace, type UnitSystem } from "../lib/format.ts";
import { activityUrl } from "../lib/links.ts";
import type { Activity, BestEffortTarget } from "../lib/stats.ts";
import type { TrainingData } from "../types/training-data.ts";

interface Props {
  bests: Array<{ target: BestEffortTarget; top: Activity[] }>;
  units: UnitSystem;
  source: TrainingData["source"];
  periodLabel: string;
}

const RACE = 1; // Strava workout_type for a run race

export function Bests({ bests, units, source, periodLabel }: Props) {
  return (
    <ChartCard
      title="Fastest runs"
      subtitle={`Quickest whole runs close to each distance · ${periodLabel}`}
      table={{
        caption: "Fastest runs by distance",
        columns: ["Distance", "Rank", "Activity", "Time", "Pace", "Date"],
        numeric: [1, 3, 4],
        rows: bests.flatMap(({ target, top }) =>
          top.map((a, i) => [
            target.label,
            i + 1,
            a.name,
            formatDuration(a.movingTime),
            formatPace(a.averageSpeed, units),
            formatDate(a.startLocal),
          ]),
        ),
      }}
    >
      <ul className="divide-y divide-line">
        {bests.map(({ target, top }) => {
          const best = top[0]!;
          return (
            <li key={target.key} className="flex items-center gap-3 py-3 first:pt-1 last:pb-1">
              <span className="w-16 shrink-0 text-sm font-semibold sm:w-24">{target.label}</span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm text-ink">
                  <span className="truncate">{best.name}</span>
                  {best.workoutType === RACE ? (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-accent px-1.5 py-px text-[10px] font-semibold text-accent-ink uppercase">
                      <TrophyIcon size={11} /> Race
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-ink-3">
                  {formatDate(best.startLocal)} · {formatDistance(best.distance, units)}
                </p>
                <ViewOnStrava href={activityUrl(best.id, source)} label={best.name} />
              </div>
              <div className="text-right">
                <p className="tabular text-lg font-semibold tracking-tight">{formatDuration(best.movingTime)}</p>
                <p className="tabular text-xs text-ink-2">{formatPace(best.averageSpeed, units)}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-ink-3">
        Moving time of the whole activity (not split times). Switch to Table for the top 3 at each distance.
      </p>
    </ChartCard>
  );
}
