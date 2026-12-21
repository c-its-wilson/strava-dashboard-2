import { WEEKDAYS_SHORT } from "../lib/dates.ts";
import { hourLabel, levelOf, levelThresholds } from "./helpers.ts";
import { Tooltip, TooltipRow } from "./Tooltip.tsx";
import { useActiveIndex } from "./useActiveIndex.ts";
import { useMeasure } from "./useMeasure.ts";

interface Props {
  /** grid[weekday 0=Mon][hour] = count */
  grid: number[][];
  label: string;
}

const LEFT = 32;
const TOP = 4;
const BOTTOM = 18;
const GAP = 2;

/** Weekday x hour-of-day heatmap of when activities start (local time). */
export function Punchcard({ grid, label }: Props) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  // Index = hour * 7 + weekday (column-major: columns are hours)
  const { active, setActive, focusProps } = useActiveIndex(24 * 7, { columns: 7 });
  const cellW = Math.max(6, (width - LEFT) / 24 - GAP);
  const cellH = Math.min(22, Math.max(12, cellW));
  const height = TOP + 7 * (cellH + GAP) + BOTTOM;
  const thresholds = levelThresholds(grid.flat());
  const activeHour = active !== null ? Math.floor(active / 7) : null;
  const activeDow = active !== null ? active % 7 : null;
  const count = activeHour !== null && activeDow !== null ? (grid[activeDow]?.[activeHour] ?? 0) : 0;

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${label}. Use arrow keys to move between hours and days.`}
          className="block -outline-offset-2"
          {...focusProps}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        >
          {WEEKDAYS_SHORT.map((d, i) => (
            <text key={d} x={0} y={TOP + i * (cellH + GAP) + cellH / 2} dy="0.32em" className="fill-ink-3 text-[10px]">
              {d}
            </text>
          ))}
          {[0, 6, 12, 18].map((h) => (
            <text key={h} x={LEFT + h * (cellW + GAP)} y={height - 4} className="tabular fill-ink-3 text-[10px]">
              {hourLabel(h)}
            </text>
          ))}
          {grid.map((row, dow) =>
            row.map((c, hour) => {
              const idx = hour * 7 + dow;
              const isActive = idx === active;
              return (
                <rect
                  key={idx}
                  x={LEFT + hour * (cellW + GAP)}
                  y={TOP + dow * (cellH + GAP)}
                  width={cellW}
                  height={cellH}
                  rx={3}
                  fill={`var(--heat-${levelOf(c, thresholds)})`}
                  stroke={isActive ? "var(--ink)" : "none"}
                  strokeWidth={isActive ? 1.5 : 0}
                  onPointerEnter={() => setActive(idx)}
                  onPointerDown={() => setActive(idx)}
                />
              );
            }),
          )}
        </svg>
      ) : (
        <div style={{ height: 200 }} />
      )}
      {active !== null && activeHour !== null && activeDow !== null && width > 0 ? (
        <Tooltip x={LEFT + activeHour * (cellW + GAP) + cellW / 2} y={TOP + activeDow * (cellH + GAP)} containerWidth={width}>
          <TooltipRow
            value={`${count} ${count === 1 ? "start" : "starts"}`}
            label={`${WEEKDAYS_SHORT[activeDow]} ${hourLabel(activeHour)}–${hourLabel((activeHour + 1) % 24)}`}
          />
        </Tooltip>
      ) : null}
    </div>
  );
}
