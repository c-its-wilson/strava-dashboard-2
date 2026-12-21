import type { ReactNode } from "react";
import { ClockIcon, HeartIcon, MountainIcon, RouteIcon } from "../components/Icons.tsx";
import { ViewOnStrava } from "../components/ViewOnStrava.tsx";
import { formatDate, formatDistance, formatElevation, formatHours, type UnitSystem } from "../lib/format.ts";
import { activityUrl } from "../lib/links.ts";
import { sportColorVar } from "../lib/sports.ts";
import type { Activity, Records as RecordData } from "../lib/stats.ts";
import type { TrainingData } from "../types/training-data.ts";

interface Props {
  records: RecordData;
  units: UnitSystem;
  source: TrainingData["source"];
  periodLabel: string;
  /** Dates need a year unless the period is a single calendar year. */
  withYear: boolean;
}

export function Records({ records, units, source, periodLabel, withYear }: Props) {
  const items: Array<{ key: string; icon: ReactNode; label: string; a: Activity | null; value: (a: Activity) => string }> = [
    {
      key: "longest",
      icon: <RouteIcon />,
      label: "Longest",
      a: records.longest,
      value: (a) => formatDistance(a.distance, units),
    },
    { key: "time", icon: <ClockIcon />, label: "Longest time", a: records.longestTime, value: (a) => formatHours(a.movingTime) },
    {
      key: "climb",
      icon: <MountainIcon />,
      label: "Biggest climb",
      a: records.biggestClimb,
      value: (a) => formatElevation(a.elevationGain, units),
    },
    { key: "kudos", icon: <HeartIcon />, label: "Most kudos", a: records.mostKudos, value: (a) => `${a.kudos} kudos` },
  ];
  const present = items.filter((i) => i.a);
  if (present.length === 0) return null;
  return (
    <section aria-labelledby="records-title" className="card fade-up p-4 sm:p-5">
      <h2 id="records-title" className="text-base font-semibold tracking-tight">
        Records
      </h2>
      <p className="mt-0.5 text-sm text-ink-2">{periodLabel}</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {present.map(({ key, icon, label, a, value }) => (
          <li key={key} className="flex gap-3 rounded-2xl bg-surface-2 p-3">
            <span className="mt-0.5 text-ink-3">{icon}</span>
            <div className="min-w-0">
              <p className="text-xs text-ink-2">{label}</p>
              <p className="text-xl font-semibold tracking-tight">{value(a!)}</p>
              <p className="flex items-center gap-1.5 truncate text-xs text-ink-3">
                <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: sportColorVar(a!.group) }} />
                <span className="truncate">
                  {a!.name} · {formatDate(a!.startLocal, !withYear)}
                </span>
              </p>
              <ViewOnStrava href={activityUrl(a!.id, source)} label={a!.name} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
