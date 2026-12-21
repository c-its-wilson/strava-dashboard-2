import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { CalendarHeatmap } from "../charts/CalendarHeatmap.tsx";
import { ChartCard, Legend, SegmentedToggle } from "../charts/ChartCard.tsx";
import { CumulativeChart } from "../charts/CumulativeChart.tsx";
import { formatWeeklyValue, hourLabel, weekLabel, weeklyValue, yearColor, type WeeklyMetric } from "../charts/helpers.ts";
import { Punchcard } from "../charts/Punchcard.tsx";
import { WeeklyChart } from "../charts/WeeklyChart.tsx";
import { useUnits } from "../data/preferences.ts";
import { useTrainingData } from "../data/training-data.ts";
import { buildDashboard } from "../lib/dashboard.ts";
import { todayKey, WEEKDAYS_SHORT } from "../lib/dates.ts";
import { distanceUnit, formatDate, formatDistance, formatHours, formatNumber, toDistance } from "../lib/format.ts";
import { SPORT_GROUPS, SPORT_LABEL, sportColorVar } from "../lib/sports.ts";
import { enrich, parsePeriod, parseSport, periodParam, yearsPresent, type SportFilter } from "../lib/stats.ts";
import { Bests } from "../sections/Bests.tsx";
import { DataNote } from "../sections/DataNote.tsx";
import { Distribution } from "../sections/Distribution.tsx";
import { FilterBar } from "../sections/FilterBar.tsx";
import { Gear } from "../sections/Gear.tsx";
import { Hero } from "../sections/Hero.tsx";
import { RecentActivities } from "../sections/RecentActivities.tsx";
import { Records } from "../sections/Records.tsx";
import { RouteGallery } from "../sections/RouteGallery.tsx";
import { StatTiles } from "../sections/StatTiles.tsx";
import { Streaks } from "../sections/Streaks.tsx";

export function Dashboard() {
  const trainingData = useTrainingData();
  const [params, setParams] = useSearchParams();
  const [units, setUnits] = useUnits(trainingData.athlete.measurementPreference === "feet" ? "imperial" : "metric");
  const [weeklyMetric, setWeeklyMetric] = useState<WeeklyMetric>("distance");

  const activities = useMemo(() => enrich(trainingData.activities), [trainingData]);
  const years = useMemo(() => yearsPresent(activities), [activities]);
  const available = useMemo(() => SPORT_GROUPS.filter((g) => activities.some((a) => a.group === g)), [activities]);

  const requestedSport = parseSport(params.get("sport"));
  const sport: SportFilter = requestedSport === "all" || available.includes(requestedSport) ? requestedSport : "all";
  const periodValue = params.get("period");
  const period = useMemo(() => parsePeriod(periodValue, years), [periodValue, years]);
  // "Today" in the athlete's timezone, and never before their newest activity,
  // so visitors in other timezones see the same numbers as the athlete.
  const latestDay = activities[0]?.day ?? "";
  const zoneToday = todayKey(new Date(), trainingData.athlete.timezone);
  const today = latestDay > zoneToday ? latestDay : zoneToday;

  const m = useMemo(() => buildDashboard({ activities, sport, period, units, today }), [activities, sport, period, units, today]);

  const updateParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === null) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  const du = distanceUnit(units);
  const effectiveWeeklyMetric: WeeklyMetric = sport === "other" || sport === "swim" ? "time" : weeklyMetric;
  const weeklyLabel = `Weekly ${effectiveWeeklyMetric === "distance" ? `distance in ${du}` : "moving time in hours"}${
    period.kind === "all" ? " · last 2 years" : ""
  }`;

  return (
    <div className="flex flex-col gap-4">
      <Hero
        athlete={trainingData.athlete}
        sport={sport}
        units={units}
        periodLabel={m.periodLabel}
        comparisonLabel={m.comparisonLabel}
        current={m.current}
        previous={m.previous}
        latest={m.withRoutes[0] ?? null}
        source={trainingData.source}
      />

      <FilterBar
        sport={sport}
        onSport={(s) => updateParam("sport", s === "all" ? null : s)}
        period={period}
        onPeriod={(v) => updateParam("period", periodParam(parsePeriod(v === "rolling" ? null : v, years)))}
        years={years}
        units={units}
        onUnits={setUnits}
        counts={m.countsInPeriod}
        available={available}
      />

      {m.inPeriod.length === 0 ? (
        <p className="card p-8 text-center text-ink-2">
          No {sport === "all" ? "" : `${SPORT_LABEL[sport].toLowerCase()} `}activities in this period.
        </p>
      ) : (
        <>
          <StatTiles current={m.current} previous={m.previous} comparisonLabel={m.comparisonLabel} units={units} />

          <ChartCard
            title="Every day"
            subtitle={`Moving time per day · ${period.kind === "all" ? "Last 12 months" : m.periodLabel}`}
            table={{
              caption: "Active days",
              columns: ["Date", "Activities", "Moving time", "Distance"],
              numeric: [1, 2, 3],
              rows: [...m.daily.values()]
                .filter((d) => d.day >= m.heatRange.start && d.day <= m.heatRange.end)
                .sort((a, b) => (a.day < b.day ? 1 : -1))
                .map((d) => [
                  formatDate(d.day),
                  d.count,
                  formatHours(d.movingTime),
                  d.distance > 0 ? formatDistance(d.distance, units) : "–",
                ]),
            }}
          >
            <CalendarHeatmap
              range={m.heatRange}
              days={m.daily}
              units={units}
              today={today}
              label="Calendar heatmap of moving time per day"
            />
          </ChartCard>

          <div className="grid gap-4 lg:grid-cols-3">
            <ChartCard
              className="lg:col-span-2"
              title="Weekly volume"
              subtitle={weeklyLabel}
              actions={
                sport === "other" || sport === "swim" ? null : (
                  <SegmentedToggle
                    label="Weekly metric"
                    value={weeklyMetric}
                    onChange={setWeeklyMetric}
                    options={[
                      { value: "distance", label: du },
                      { value: "time", label: "hours" },
                    ]}
                  />
                )
              }
              legend={
                m.weeklyGroups.length > 1 ? (
                  <Legend items={m.weeklyGroups.map((g) => ({ label: SPORT_LABEL[g], color: sportColorVar(g) }))} />
                ) : undefined
              }
              table={{
                caption: weeklyLabel,
                columns: [
                  "Week of",
                  ...m.weeklyGroups.map((g) => SPORT_LABEL[g]),
                  ...(m.weeklyGroups.length > 1 ? ["Total"] : []),
                ],
                numeric: m.weeklyGroups.map((_, i) => i + 1).concat(m.weeklyGroups.length > 1 ? [m.weeklyGroups.length + 1] : []),
                rows: [...m.weekly].reverse().map((w) => {
                  const vals = m.weeklyGroups.map((g) => weeklyValue(w, g, effectiveWeeklyMetric, units));
                  const cells = vals.map((v) => formatWeeklyValue(v, effectiveWeeklyMetric, units));
                  if (m.weeklyGroups.length > 1)
                    cells.push(
                      formatWeeklyValue(
                        vals.reduce((s, v) => s + v, 0),
                        effectiveWeeklyMetric,
                        units,
                      ),
                    );
                  return [weekLabel(w.weekStart, m.weeklyRange).replace(/^Week of /, ""), ...cells];
                }),
              }}
            >
              <WeeklyChart
                weeks={m.weekly}
                range={m.weeklyRange}
                groups={m.weeklyGroups}
                metric={effectiveWeeklyMetric}
                units={units}
                label={weeklyLabel}
              />
            </ChartCard>
            <Streaks streaks={m.streaks} eddington={m.eddington} units={units} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {m.cumulative.length > 0 ? (
              <ChartCard
                title="Year on year"
                subtitle={`Cumulative distance (${du}) through the year`}
                legend={
                  m.cumulative.length > 1 ? (
                    <Legend
                      items={[...m.cumulative]
                        .sort((a, b) => b.year - a.year)
                        .map((y) => ({
                          label: String(y.year),
                          color: yearColor(y.year, m.highlightYear),
                          shape: "line" as const,
                        }))}
                    />
                  ) : undefined
                }
                table={{
                  caption: "Total distance per year",
                  columns: ["Year", `Distance (${du})`],
                  numeric: [1],
                  rows: [...m.cumulative]
                    .sort((a, b) => b.year - a.year)
                    .map((y) => [y.year, formatNumber(toDistance(y.total, units), 1)]),
                }}
              >
                <CumulativeChart
                  years={m.cumulative}
                  highlightYear={m.highlightYear}
                  units={units}
                  label={`Cumulative distance per year in ${du}`}
                />
              </ChartCard>
            ) : null}
            <ChartCard
              className={m.cumulative.length > 0 ? "" : "lg:col-span-2"}
              title="When I train"
              subtitle={`Start times by weekday and hour · ${m.periodLabel}`}
              table={{
                caption: "Activity starts by weekday and hour",
                columns: ["Day", "Hour", "Starts"],
                numeric: [2],
                rows: m.punchcard.flatMap((row, d) =>
                  row.flatMap((c, h) => (c > 0 ? [[WEEKDAYS_SHORT[d]!, `${hourLabel(h)}–${hourLabel((h + 1) % 24)}`, c]] : [])),
                ),
              }}
            >
              <Punchcard grid={m.punchcard} label="Heatmap of activity start times by weekday and hour" />
            </ChartCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {m.bests.length > 0 ? (
              <Bests bests={m.bests} units={units} source={trainingData.source} periodLabel={m.periodLabel} />
            ) : null}
            <Records
              records={m.records}
              units={units}
              source={trainingData.source}
              periodLabel={m.periodLabel}
              withYear={period.kind !== "year"}
            />
            <Distribution activities={m.inPeriod} sport={sport} units={units} periodLabel={m.periodLabel} />
            <Gear gear={trainingData.gear} units={units} />
          </div>

          <RouteGallery activities={m.withRoutes} units={units} source={trainingData.source} />
          <RecentActivities activities={m.recent} units={units} source={trainingData.source} />
        </>
      )}

      <DataNote trainingData={trainingData} />
    </div>
  );
}
