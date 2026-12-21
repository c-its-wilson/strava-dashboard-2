import { scaleLinear } from "d3-scale";
import type { PointerEvent } from "react";
import { line } from "d3-shape";
import { monthShort } from "../lib/dates.ts";
import { formatDate, formatNumber, toDistance, distanceUnit, type UnitSystem } from "../lib/format.ts";
import { calendarDay, type YearCumulative } from "../lib/stats.ts";
import { tickFormatter, yearColor } from "./helpers.ts";
import { Tooltip, TooltipRow } from "./Tooltip.tsx";
import { useActiveIndex } from "./useActiveIndex.ts";
import { useMeasure } from "./useMeasure.ts";

interface Props {
  years: YearCumulative[];
  highlightYear: number;
  units: UnitSystem;
  label: string;
}

const HEIGHT = 240;
const M = { top: 12, right: 56, bottom: 24, left: 44 };
const DAYS = 366;
// Month starts on the 366-day leap calendar used by cumulativeByYear.
const MONTH_STARTS = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];

export function CumulativeChart({ years, highlightYear, units, label }: Props) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const { active, setActive, focusProps } = useActiveIndex(DAYS);

  const innerW = Math.max(0, width - M.left - M.right);
  const innerH = HEIGHT - M.top - M.bottom;
  const conv = (m: number) => toDistance(m, units);
  const max = Math.max(1, ...years.map((y) => conv(y.total)));
  const x = scaleLinear()
    .domain([0, DAYS - 1])
    .range([0, innerW]);
  const y = scaleLinear().domain([0, max]).nice(4).range([innerH, 0]);
  const ticks = y.ticks(4);
  const fmtTick = tickFormatter(ticks);
  const path = line<number>()
    .x((_, i) => x(i))
    .y((v) => y(conv(v)));

  // Draw muted years first so the highlighted one sits on top.
  const ordered = [...years].sort((a, b) => (a.year === highlightYear ? 1 : b.year === highlightYear ? -1 : a.year - b.year));
  const highlighted = years.find((yr) => yr.year === highlightYear);

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - M.left;
    const idx = Math.round(x.invert(Math.max(0, Math.min(innerW, px))));
    setActive(Math.max(0, Math.min(DAYS - 1, idx)));
  };

  const activeRows =
    active !== null
      ? years
          .filter((yr) => active < yr.cumulative.length)
          .sort((a, b) => b.year - a.year)
          .map((yr) => ({ yr, v: conv(yr.cumulative[active]!) }))
      : [];
  const dateLabel = active !== null ? formatDate(calendarDay(active), true) : "";

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 ? (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${label}. Use left and right arrow keys to move through the year.`}
          className="block touch-pan-y -outline-offset-2"
          {...focusProps}
          onPointerMove={onPointerMove}
          onPointerDown={onPointerMove}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        >
          <g transform={`translate(${M.left},${M.top})`}>
            {ticks.map((t) => (
              <g key={t} transform={`translate(0,${y(t)})`}>
                <line x1={0} x2={innerW} stroke={t === 0 ? "var(--axis)" : "var(--grid)"} shapeRendering="crispEdges" />
                <text x={-8} dy="0.32em" textAnchor="end" className="tabular fill-ink-3 text-[11px]">
                  {fmtTick(t)}
                </text>
              </g>
            ))}
            {MONTH_STARTS.map((d, m) =>
              innerW / 12 >= 26 || m % 3 === 0 ? (
                <text key={m} x={x(d)} y={innerH + 16} className="fill-ink-3 text-[11px]">
                  {monthShort(m)}
                </text>
              ) : null,
            )}

            {ordered.map((yr) => (
              <path
                key={yr.year}
                d={path(yr.cumulative) ?? ""}
                fill="none"
                stroke={yearColor(yr.year, highlightYear)}
                strokeWidth={yr.year === highlightYear ? 2.5 : 1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}

            {highlighted && highlighted.cumulative.length > 0 ? (
              <g transform={`translate(${x(highlighted.cumulative.length - 1)},${y(conv(highlighted.total))})`}>
                <circle r={4.5} fill="var(--heat-4)" stroke="var(--surface)" strokeWidth={2} />
                <text x={8} dy="0.32em" className="fill-ink text-[12px] font-semibold">
                  {highlighted.year}
                </text>
              </g>
            ) : null}

            {active !== null ? (
              <g>
                <line x1={x(active)} x2={x(active)} y1={0} y2={innerH} stroke="var(--axis)" shapeRendering="crispEdges" />
                {activeRows.map(({ yr, v }) => (
                  <circle
                    key={yr.year}
                    cx={x(active)}
                    cy={y(v)}
                    r={4}
                    fill={yearColor(yr.year, highlightYear)}
                    stroke="var(--surface)"
                    strokeWidth={2}
                  />
                ))}
              </g>
            ) : null}
          </g>
        </svg>
      ) : (
        <div style={{ height: HEIGHT }} />
      )}
      {active !== null && activeRows.length > 0 && width > 0 ? (
        <Tooltip x={M.left + x(active)} y={M.top + y(activeRows[0]!.v)} containerWidth={width}>
          <p className="mb-1 font-medium text-ink">By {dateLabel}</p>
          {activeRows.map(({ yr, v }) => (
            <TooltipRow
              key={yr.year}
              color={yearColor(yr.year, highlightYear)}
              value={`${formatNumber(v, v < 100 ? 1 : 0)} ${distanceUnit(units)}`}
              label={String(yr.year)}
            />
          ))}
        </Tooltip>
      ) : null}
    </div>
  );
}
