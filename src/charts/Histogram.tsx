import { scaleBand, scaleLinear } from "d3-scale";
import { formatNumber } from "../lib/format.ts";
import type { Bin } from "../lib/stats.ts";
import { columnPath, sparseIndexes } from "./marks.ts";
import { Tooltip, TooltipRow } from "./Tooltip.tsx";
import { useActiveIndex } from "./useActiveIndex.ts";
import { useMeasure } from "./useMeasure.ts";

interface Props {
  bins: Bin[];
  /** Full range label for tooltips/tables, e.g. "5:00–5:15 /km" */
  rangeLabel: (b: Bin) => string;
  /** Short axis label for a bin's lower edge */
  tickLabel: (b: Bin) => string;
  color: string;
  noun: [singular: string, plural: string];
  label: string;
}

const HEIGHT = 190;
const M = { top: 10, right: 4, bottom: 24, left: 32 };

export function Histogram({ bins, rangeLabel, tickLabel, color, noun, label }: Props) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const { active, setActive, focusProps } = useActiveIndex(bins.length);
  const innerW = Math.max(0, width - M.left - M.right);
  const innerH = HEIGHT - M.top - M.bottom;
  const max = Math.max(1, ...bins.map((b) => b.count));
  const y = scaleLinear().domain([0, max]).nice(4).range([innerH, 0]);
  const x = scaleBand<number>()
    .domain(bins.map((_, i) => i))
    .range([0, innerW])
    .paddingInner(0);
  const ticks = y.ticks(Math.min(4, max)).filter(Number.isInteger);
  const labelled = sparseIndexes(bins.length, Math.max(2, Math.floor(innerW / 56)));
  const barW = Math.max(1, x.bandwidth() - 2); // 2px surface gap between touching bars

  const activeBin = active !== null ? bins[active] : undefined;

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 ? (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${label}. Use left and right arrow keys to read each bar.`}
          className="block -outline-offset-2"
          {...focusProps}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        >
          <g transform={`translate(${M.left},${M.top})`}>
            {ticks.map((t) => (
              <g key={t} transform={`translate(0,${y(t)})`}>
                <line x1={0} x2={innerW} stroke={t === 0 ? "var(--axis)" : "var(--grid)"} shapeRendering="crispEdges" />
                <text x={-8} dy="0.32em" textAnchor="end" className="tabular fill-ink-3 text-[11px]">
                  {formatNumber(t)}
                </text>
              </g>
            ))}
            {bins.map((b, i) => {
              const h = innerH - y(b.count);
              const bx = (x(i) ?? 0) + 1;
              return (
                <g key={i} opacity={active !== null && active !== i ? 0.45 : 1}>
                  {b.count > 0 ? <path d={columnPath(bx, innerH - h, barW, h, Math.min(4, barW / 2))} fill={color} /> : null}
                  <rect
                    x={x(i) ?? 0}
                    y={0}
                    width={x.bandwidth()}
                    height={innerH}
                    fill="transparent"
                    onPointerEnter={() => setActive(i)}
                    onPointerDown={() => setActive(i)}
                  />
                  {labelled.has(i) ? (
                    <text
                      x={(x(i) ?? 0) + x.bandwidth() / 2}
                      y={innerH + 16}
                      textAnchor="middle"
                      className="tabular fill-ink-3 text-[11px]"
                    >
                      {tickLabel(b)}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
        </svg>
      ) : (
        <div style={{ height: HEIGHT }} />
      )}
      {activeBin && active !== null && width > 0 ? (
        <Tooltip x={M.left + (x(active) ?? 0) + x.bandwidth() / 2} y={M.top + y(activeBin.count)} containerWidth={width}>
          <TooltipRow
            shape="rect"
            color={color}
            value={`${activeBin.count} ${activeBin.count === 1 ? noun[0] : noun[1]}`}
            label={rangeLabel(activeBin)}
          />
        </Tooltip>
      ) : null}
    </div>
  );
}
