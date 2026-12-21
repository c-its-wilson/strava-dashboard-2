import { ViewOnStrava } from "../components/ViewOnStrava.tsx";
import { formatRelative } from "../lib/format.ts";
import { athleteUrl } from "../lib/links.ts";
import type { TrainingData } from "../types/training-data.ts";

/** Data provenance: freshness, source, link back to Strava, device attribution. */
export function DataNote({ trainingData }: { trainingData: TrainingData }) {
  const synced = new Date(trainingData.generatedAt);
  const garmin = [
    ...new Set(trainingData.activities.map((a) => a.deviceName).filter((d): d is string => !!d && /^garmin\b/i.test(d))),
  ];
  return (
    <aside
      aria-label="About this data"
      className="mt-4 flex flex-col gap-2 rounded-2xl border border-dashed border-line p-4 text-xs text-ink-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="space-y-1">
        <p>
          {trainingData.source === "mock" ? "Demo data generated " : "Synced from Strava "}
          <time dateTime={trainingData.generatedAt} title={synced.toLocaleString("en-GB")}>
            {formatRelative(trainingData.generatedAt)}
          </time>
          {" · "}
          {trainingData.activities.length.toLocaleString("en-GB")} public activities
        </p>
        {trainingData.source === "mock" ? <p>This is sample data. See the README to connect a Strava account.</p> : null}
        {garmin.length > 0 ? <p>Includes activities recorded on {garmin.join(", ")}.</p> : null}
      </div>
      <ViewOnStrava
        href={athleteUrl(trainingData.athlete.id, trainingData.source)}
        label={`${trainingData.athlete.firstname}’s profile`}
      />
    </aside>
  );
}
