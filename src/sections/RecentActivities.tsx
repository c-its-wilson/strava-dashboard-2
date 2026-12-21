import { ViewOnStrava } from "../components/ViewOnStrava.tsx";
import {
  formatDate,
  formatDistance,
  formatDuration,
  formatPace,
  formatSpeed,
  formatSwimPace,
  type UnitSystem,
} from "../lib/format.ts";
import { activityUrl } from "../lib/links.ts";
import { sportColorVar, sportTypeLabel } from "../lib/sports.ts";
import type { Activity } from "../lib/stats.ts";
import type { TrainingData } from "../types/training-data.ts";

interface Props {
  activities: Activity[];
  units: UnitSystem;
  source: TrainingData["source"];
}

export function RecentActivities({ activities, units, source }: Props) {
  if (activities.length === 0) return null;
  return (
    <section aria-labelledby="recent-title" className="card fade-up p-4 sm:p-5">
      <h2 id="recent-title" className="text-base font-semibold tracking-tight">
        Latest activities
      </h2>
      <ul className="mt-2 divide-y divide-line">
        {activities.map((a) => (
          <li key={a.id} className="flex items-start gap-3 py-3">
            <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: sportColorVar(a.group) }} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{a.name}</p>
              <p className="truncate text-xs text-ink-3">
                {sportTypeLabel(a.sportType)} · {formatDate(a.startLocal)}
                {/* Garmin's brand rules require naming the device for Garmin-sourced data */}
                {a.deviceName ? ` · ${a.deviceName}` : ""}
              </p>
              <ViewOnStrava href={activityUrl(a.id, source)} label={a.name} />
            </div>
            <dl className="tabular grid shrink-0 grid-cols-[auto_auto] gap-x-2 text-right text-xs">
              {a.distance > 0 ? (
                <>
                  <dt className="sr-only">Distance</dt>
                  <dd className="col-span-2 text-sm font-semibold text-ink">{formatDistance(a.distance, units)}</dd>
                </>
              ) : null}
              <dt className="sr-only">Moving time</dt>
              <dd className="col-span-2 text-ink-2">{formatDuration(a.movingTime)}</dd>
              {a.distance > 0 && a.averageSpeed > 0 ? (
                <>
                  <dt className="sr-only">{a.group === "ride" ? "Average speed" : "Average pace"}</dt>
                  <dd className="col-span-2 text-ink-3">
                    {a.group === "ride"
                      ? formatSpeed(a.averageSpeed, units)
                      : a.group === "swim"
                        ? formatSwimPace(a.averageSpeed, units)
                        : formatPace(a.averageSpeed, units)}
                  </dd>
                </>
              ) : null}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
