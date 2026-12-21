import { scaleBand, scaleLinear } from "d3-scale";
import { monthShort, toUtcMs, type DayRange } from "../lib/dates.ts";
import type { UnitSystem } from "../lib/format.ts";
import { SPORT_LABEL, sportColorVar, type SportGroup } from "../lib/sports.ts";
import type { WeekTotal } from "../lib/stats.ts";
import { formatWeeklyValue, tickFormatter, weekLabel, weeklyValue, type WeeklyMetric } from "./helpers.ts";
import { columnPath } from "./marks.ts";
import { Tooltip, TooltipRow } from "./Tooltip.tsx";
import { useActiveIndex } from "./useActiveIndex.ts";
import { useMeasure } from "./useMeasure.ts";

interface Props {
  weeks: WeekTotal[];
  /** The date range the totals cover; weeks overlapping its edges are partial */
  range: DayRange;
  groups: SportGroup[];
  metric: WeeklyMetric;
  units: UnitSystem;
  label: string;
}

const HEIGHT = 220;
const M = { top: 10, right: 4, bottom: 24, left: 40 };
const GAP = 2;

export function WeeklyChart({ weeks, range, groups, metric, units, label }: Props) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const { active, setActive, focusProps } = useActiveIndex(weeks.length);

  const innerW = Math.max(0, width - M.left - M.right);
  const innerH = HEIGHT - M.top - M.bottom;
  const totals = weeks.map((w) => groups.reduce((s, g) => s + weeklyValue(w, g, metric, units), 0));
  const max = Math.max(1, ...totals);
  const y = scaleLinear().domain([0, max]).nice(4).range([innerH, 0]);
  const x = scaleBand<number>()
    .domain(weeks.map((_, i) => i))
    .range([0, innerW])
    .paddingInner(weeks.length > 40 ? 0.2 : 0.3);
  const barW = Math.max(1.5, Math.min(24, x.bandwidth()));
  const ticks = y.ticks(4);
  const fmtTick = tickFormatter(ticks);

  // Month labels at the first week of each month, thinned to avoid collisions.
  const monthLabels: Array<{ i: number; text: string }> = [];
  let lastX = -Infinity;
  // A partial first week is labelled by its first in-range day, not its
  // Monday (which may be in the previous month or year).
  const labelDay = (start: string) => new Date(toUtcMs(start < range.start ? range.start : start));
  weeks.forEach((w, i) => {
    const d = labelDay(w.weekStart);
    const prev = i > 0 ? labelDay(weeks[i - 1]!.weekStart) : null;
    if (prev && prev.getUTCMonth() === d.getUTCMonth()) return;
    const px = (x(i) ?? 0) + x.bandwidth() / 2;
    if (px - lastX < 34) return;
    const showYear = d.getUTCMonth() === 0 || monthLabels.length === 0;
    monthLabels.push({
      i,
      text: showYear ? `${monthShort(d.getUTCMonth())} ’${String(d.getUTCFullYear()).slice(2)}` : monthShort(d.getUTCMonth()),
    });
    lastX = px + (showYear ? 14 : 0);
  });

  const activeWeek = active !== null ? weeks[active] : undefined;
  const activeTotal = active !== null ? (totals[active] ?? 0) : 0;

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 ? (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${label}. Use left and right arrow keys to read each week.`}
          className="block overflow-visible -outline-offset-2"
          {...focusProps}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        >
          <g transform={`translate(${M.left},${M.top})`}>
            {ticks.map((t) => (
              <g key={t} transform={`translate(0,${y(t)})`}>
                <line
                  x1={0}
                  x2={innerW}
                  stroke={t === 0 ? "var(--axis)" : "var(--grid)"}
                  strokeWidth={1}
                  shapeRendering="crispEdges"
                />
                <text x={-8} dy="0.32em" textAnchor="end" className="tabular fill-ink-3 text-[11px]">
                  {fmtTick(t)}
                </text>
              </g>
            ))}

            {weeks.map((w, i) => {
              const bx = (x(i) ?? 0) + (x.bandwidth() - barW) / 2;
              let bottom = innerH;
              const segs = groups.map((g) => ({ g, v: weeklyValue(w, g, metric, units) })).filter((s) => s.v > 0);
              const dim = active !== null && active !== i;
              return (
                <g key={w.weekStart} opacity={dim ? 0.45 : 1} style={{ transition: "opacity 120ms" }}>
                  {segs.map((s, si) => {
                    const h = innerH - y(s.v);
                    const top = bottom - h;
                    const isTop = si === segs.length - 1;
                    const drawH = Math.max(0, bottom - top - (si > 0 ? GAP : 0));
                    const drawBottom = bottom - (si > 0 ? GAP : 0);
                    bottom = top;
                    if (drawH < 0.5) return null;
                    return isTop ? (
                      <path
                        key={s.g}
                        d={columnPath(bx, drawBottom - drawH, barW, drawH, Math.min(4, barW / 2))}
                        fill={sportColorVar(s.g)}
                      />
                    ) : (
                      <rect key={s.g} x={bx} y={drawBottom - drawH} width={barW} height={drawH} fill={sportColorVar(s.g)} />
                    );
                  })}
                  {/* Hit target: the whole column band */}
                  <rect
                    x={x(i) ?? 0}
                    y={0}
                    width={Math.max(x.step(), 1)}
                    height={innerH}
                    fill="transparent"
                    onPointerEnter={() => setActive(i)}
                    onPointerDown={() => setActive(i)}
                  />
                </g>
              );
            })}

            {monthLabels.map((m) => (
              <text
                key={m.i}
                x={(x(m.i) ?? 0) + x.bandwidth() / 2}
                y={innerH + 16}
                textAnchor="middle"
                className="fill-ink-3 text-[11px]"
              >
                {m.text}
              </text>
            ))}
          </g>
        </svg>
      ) : (
        <div style={{ height: HEIGHT }} />
      )}
      {activeWeek && width > 0 ? (
        <Tooltip x={M.left + (x(active!) ?? 0) + x.bandwidth() / 2} y={M.top + y(activeTotal)} containerWidth={width}>
          <p className="mb-1 font-medium text-ink">{weekLabel(activeWeek.weekStart, range)}</p>
          {groups
            .filter((g) => weeklyValue(activeWeek, g, metric, units) > 0)
            .map((g) => (
              <TooltipRow
                key={g}
                shape="rect"
                color={sportColorVar(g)}
                value={formatWeeklyValue(weeklyValue(activeWeek, g, metric, units), metric, units)}
                label={SPORT_LABEL[g]}
              />
            ))}
          {groups.length > 1 || activeTotal === 0 ? (
            <TooltipRow value={formatWeeklyValue(activeTotal, metric, units)} label={activeTotal === 0 ? "rest week" : "total"} />
          ) : null}
        </Tooltip>
      ) : null}
    </div>
  );
}
