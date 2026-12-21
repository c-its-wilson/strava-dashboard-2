import { RouteArt } from "../charts/RouteArt.tsx";
import { DeltaChip } from "../components/DeltaChip.tsx";
import { ViewOnStrava } from "../components/ViewOnStrava.tsx";
import { formatDate, formatDistance, formatDuration, formatNumber, type UnitSystem } from "../lib/format.ts";
import { heroFigure } from "../lib/headline.ts";
import { siteConfig } from "../site.config.ts";
import { activityUrl } from "../lib/links.ts";
import { distanceMatters, SPORT_LABEL, sportColorVar } from "../lib/sports.ts";
import { delta, type Activity, type SportFilter, type Totals } from "../lib/stats.ts";
import type { TrainingData, TrainingAthlete } from "../types/training-data.ts";

interface Props {
  athlete: TrainingAthlete;
  sport: SportFilter;
  units: UnitSystem;
  periodLabel: string;
  comparisonLabel: string | null;
  current: Totals;
  previous: Totals | null;
  /** Most recent activity with a route in the current filter, if any */
  latest: Activity | null;
  source: TrainingData["source"];
}

export function Hero({ athlete, sport, units, periodLabel, comparisonLabel, current, previous, latest, source }: Props) {
  const byDistance = distanceMatters(sport) && current.distance > 0;
  const figure = heroFigure(sport, current, units);
  const change = previous
    ? delta(byDistance ? current.distance : current.movingTime, byDistance ? previous.distance : previous.movingTime)
    : null;
  const showIdentity = siteConfig.showIdentity;
  const name = showIdentity ? `${athlete.firstname} ${athlete.lastname}`.trim() : siteConfig.publicName;
  const initials = `${athlete.firstname.charAt(0)}${athlete.lastname.charAt(0)}`.toUpperCase() || "?";
  const sportText = sport === "all" ? "Everything" : SPORT_LABEL[sport];
  const isMock = source === "mock";

  return (
    <section
      aria-labelledby="hero-name"
      className="grid gap-6 pt-8 pb-6 sm:pt-12 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:items-center"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          {!showIdentity ? null : athlete.avatarUrl ? (
            <img
              src={athlete.avatarUrl}
              alt=""
              width={44}
              height={44}
              className="size-11 rounded-full border border-line object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-ink"
            >
              {initials}
            </span>
          )}
          <div className="min-w-0">
            <h1 id="hero-name" className="truncate text-lg font-semibold tracking-tight">
              {name || "Athlete"}
            </h1>
            <p className="truncate text-sm text-ink-2">
              {[athlete.city, athlete.country].filter(Boolean).join(", ") || "On the move"}
            </p>
          </div>
          {isMock ? (
            <span
              className="ml-auto shrink-0 rounded-full border border-dashed border-ink-3 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-ink-2 uppercase md:ml-4"
              title="Generated sample data. Connect a Strava account to show real activities."
            >
              Demo data
            </span>
          ) : null}
        </div>
        {athlete.bio ? <p className="mt-4 max-w-xl text-base text-pretty text-ink-2">{athlete.bio}</p> : null}

        <p className="eyebrow mt-8">
          {sportText} · {periodLabel}
        </p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <span className="text-6xl leading-none font-semibold tracking-tighter sm:text-8xl">{figure.value}</span>
          <span className="text-2xl font-medium text-ink-2 sm:text-3xl">{figure.unit}</span>
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
          <span>
            {formatNumber(current.count)} {current.count === 1 ? "activity" : "activities"} · {formatMoving(current.movingTime)}{" "}
            moving
          </span>
          {change !== null && comparisonLabel ? <DeltaChip value={change} label={comparisonLabel} /> : null}
        </p>
      </div>

      {latest?.route ? <LatestOuting activity={latest} units={units} source={source} /> : null}
    </section>
  );
}

function LatestOuting({ activity: a, units, source }: { activity: Activity; units: UnitSystem; source: TrainingData["source"] }) {
  return (
    <figure className="card fade-up relative hidden overflow-hidden p-4 md:block">
      <div
        className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-accent opacity-10 blur-2xl"
        aria-hidden
      />
      <p className="eyebrow">Latest outing</p>
      <RouteArt
        encoded={a.route!}
        size={240}
        strokeWidth={2.5}
        color={sportColorVar(a.group)}
        className="mt-2 aspect-[4/3] w-full"
      />
      <figcaption className="mt-2">
        <p className="truncate font-semibold">{a.name}</p>
        <p className="tabular text-sm text-ink-2">
          {formatDistance(a.distance, units)} · {formatDuration(a.movingTime)} · {formatDate(a.startLocal, true)}
        </p>
        <ViewOnStrava href={activityUrl(a.id, source)} label={a.name} />
      </figcaption>
    </figure>
  );
}

function formatMoving(seconds: number): string {
  const mins = Math.round(seconds / 60);
  const h = Math.floor(mins / 60);
  return h > 0 ? `${formatNumber(h)}h ${mins % 60}m` : `${mins}m`;
}
