import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  addDays,
  daysBetween,
  monthShort,
  toUtcMs,
  weekStart,
  WEEKDAYS_SHORT,
  type DayKey,
  type DayRange,
} from "../lib/dates.ts";
import { formatDate, formatDistance, formatHours, type UnitSystem } from "../lib/format.ts";
import { SPORT_LABEL } from "../lib/sports.ts";
import type { DayTotal } from "../lib/stats.ts";
import { levelOf, levelThresholds } from "./helpers.ts";
import { Tooltip, TooltipRow } from "./Tooltip.tsx";
import { useActiveIndex } from "./useActiveIndex.ts";
import { useMeasure } from "./useMeasure.ts";

interface Props {
  range: DayRange;
  days: Map<DayKey, DayTotal>;
  units: UnitSystem;
  today: DayKey;
  label: string;
}

const LEFT = 30;
const TOP = 18;
const GAP = 3;
const MIN_CELL = 11;
const MAX_CELL = 16;

/** Contribution-style calendar; intensity is moving time (comparable across sports). */
export function CalendarHeatmap({ range, days, units, today, label }: Props) {
  const [measureRef, width] = useMeasure<HTMLDivElement>();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollLeft, setScrollLeft] = useState(0);

  const first = weekStart(range.start);
  const totalDays = daysBetween(first, range.end) + 1;
  const weeks = Math.ceil(totalDays / 7);
  const cell = Math.max(MIN_CELL, Math.min(MAX_CELL, Math.floor((width - LEFT) / weeks) - GAP));
  const svgW = LEFT + weeks * (cell + GAP);
  const svgH = TOP + 7 * (cell + GAP);

  const inView = (d: DayKey) => d >= range.start && d <= range.end && d <= today;
  const values: number[] = [];
  for (const [k, v] of days) if (inView(k)) values.push(v.movingTime);
  const thresholds = levelThresholds(values);

  // Cells are indexed column-major (week, then weekday) for keyboard nav.
  // Keyboard navigation stays on real days (not the padding before the range start or after today).
  const lastDay = range.end < today ? range.end : today;
  const { active, setActive, focusProps } = useActiveIndex(weeks * 7, {
    columns: 7,
    min: Math.max(0, daysBetween(first, range.start)),
    max: daysBetween(first, lastDay),
  });
  const activeDay = active !== null ? addDays(first, active) : null;
  const activeData = activeDay ? days.get(activeDay) : undefined;

  // Start scrolled to the most recent weeks when the grid overflows (phones).
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [svgW, width, range.end]);

  // Keep the active cell visible when moving with the keyboard.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || active === null) return;
    const x = LEFT + Math.floor(active / 7) * (cell + GAP);
    if (x < el.scrollLeft + LEFT) el.scrollLeft = x - LEFT;
    else if (x + cell > el.scrollLeft + el.clientWidth) el.scrollLeft = x + cell - el.clientWidth;
  }, [active, cell]);

  const months: Array<{ x: number; text: string }> = [];
  let lastMonth = -1;
  let lastX = -Infinity;
  for (let w = 0; w < weeks; w++) {
    // Label a column by its first in-range day, so a year view's first column
    // (whose Monday is in December) reads "Jan".
    const monday = addDays(first, w * 7);
    const d = new Date(toUtcMs(monday < range.start ? range.start : monday));
    if (d.getUTCMonth() !== lastMonth) {
      const x = LEFT + w * (cell + GAP);
      if (x - lastX >= 28) {
        months.push({ x, text: monthShort(d.getUTCMonth()) });
        lastX = x;
      }
      lastMonth = d.getUTCMonth();
    }
  }

  // The tooltip only shows while its cell is within the scrolled viewport.
  const cellVisible = (idx: number) => {
    const x = cellX(idx) - scrollLeft;
    return x >= 0 && x + cell <= width;
  };
  const cellX = (idx: number) => LEFT + Math.floor(idx / 7) * (cell + GAP);
  const cellY = (idx: number) => TOP + (idx % 7) * (cell + GAP);

  return (
    <div ref={measureRef} className="relative w-full">
      <div
        ref={scrollRef}
        onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
        className="overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:thin]"
      >
        {width > 0 ? (
          <svg
            width={svgW}
            height={svgH}
            role="img"
            aria-label={`${label}. Use arrow keys to move between days.`}
            className="block -outline-offset-2"
            {...focusProps}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          >
            {months.map((m) => (
              <text key={`${m.x}`} x={m.x} y={11} className="fill-ink-3 text-[11px]">
                {m.text}
              </text>
            ))}
            {[0, 2, 4].map((wd) => (
              <text key={wd} x={0} y={TOP + wd * (cell + GAP) + cell / 2} dy="0.32em" className="fill-ink-3 text-[10px]">
                {WEEKDAYS_SHORT[wd]}
              </text>
            ))}
            {Array.from({ length: weeks * 7 }, (_, idx) => {
              const day = addDays(first, idx);
              if (!inView(day)) return null;
              const data = days.get(day);
              const level = levelOf(data?.movingTime ?? 0, thresholds);
              const isActive = idx === active;
              return (
                <rect
                  key={day}
                  x={cellX(idx)}
                  y={cellY(idx)}
                  width={cell}
                  height={cell}
                  rx={3}
                  fill={`var(--heat-${level})`}
                  stroke={isActive ? "var(--ink)" : "none"}
                  strokeWidth={isActive ? 1.5 : 0}
                  onPointerEnter={() => setActive(idx)}
                  onPointerDown={() => setActive(idx)}
                />
              );
            })}
          </svg>
        ) : (
          <div style={{ height: svgH }} />
        )}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-ink-3" aria-hidden>
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="inline-block size-2.5 rounded-[3px]" style={{ background: `var(--heat-${l})` }} />
        ))}
        <span>More</span>
      </div>
      {activeDay && active !== null && width > 0 && inView(activeDay) && cellVisible(active) ? (
        <Tooltip x={cellX(active) - scrollLeft + cell / 2} y={cellY(active)} containerWidth={width}>
          <p className="mb-1 font-medium text-ink">{formatDate(activeDay)}</p>
          {activeData ? (
            <>
              <TooltipRow
                value={formatHours(activeData.movingTime)}
                label={`${activeData.count} ${activeData.count === 1 ? "activity" : "activities"}`}
              />
              {activeData.distance > 0 ? (
                <TooltipRow value={formatDistance(activeData.distance, units)} label="distance" />
              ) : null}
              <p className="mt-0.5 text-ink-3">{activeData.groups.map((g) => SPORT_LABEL[g]).join(" · ")}</p>
            </>
          ) : (
            <p className="text-ink-2">Rest day</p>
          )}
        </Tooltip>
      ) : null}
    </div>
  );
}
