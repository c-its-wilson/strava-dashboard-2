import { RouteArt } from "../charts/RouteArt.tsx";
import { formatDate, formatDistance, type UnitSystem } from "../lib/format.ts";
import { activityUrl } from "../lib/links.ts";
import { SPORT_LABEL, sportColorVar } from "../lib/sports.ts";
import type { Activity } from "../lib/stats.ts";
import type { TrainingData } from "../types/training-data.ts";

interface Props {
  activities: Activity[];
  units: UnitSystem;
  source: TrainingData["source"];
}

/**
 * Recent routes as line art. Shapes only - no map, and the sync cuts privacy
 * zones around every start and finish so those points aren't published.
 */
export function RouteGallery({ activities, units, source }: Props) {
  if (activities.length === 0) return null;
  return (
    <section aria-labelledby="routes-title" className="card fade-up p-4 sm:p-5">
      <h2 id="routes-title" className="text-base font-semibold tracking-tight">
        Route art
      </h2>
      <p className="mt-0.5 text-sm text-ink-2">The shapes of recent outings, with start and finish areas removed for privacy</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {activities.map((a, i) => {
          const href = activityUrl(a.id, source);
          const body = (
            <>
              <div className="grid aspect-square place-items-center rounded-xl bg-surface-2 p-3 transition-colors group-hover:bg-surface-3">
                <RouteArt
                  encoded={a.route!}
                  size={120}
                  strokeWidth={2}
                  color={sportColorVar(a.group)}
                  delay={i * 60}
                  className="size-full"
                />
              </div>
              <p className="mt-2 truncate text-sm font-medium text-ink">{a.name}</p>
              <p className="truncate text-xs text-ink-3">
                {SPORT_LABEL[a.group]} · {formatDistance(a.distance, units)} · {formatDate(a.startLocal, true)}
              </p>
              {href ? <p className="strava-link mt-0.5 text-xs">View on Strava</p> : null}
            </>
          );
          return (
            <li key={a.id} className="min-w-0">
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded-xl"
                  aria-label={`${a.name}, ${formatDate(a.startLocal)}. View on Strava (opens in a new tab)`}
                >
                  {body}
                </a>
              ) : (
                <div className="group">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
