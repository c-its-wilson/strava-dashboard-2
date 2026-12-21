import { useId, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { SegmentedToggle } from "../charts/ChartCard.tsx";
import type { UnitSystem } from "../lib/format.ts";
import { SPORT_GROUPS, SPORT_LABEL, sportColorVar, type SportGroup } from "../lib/sports.ts";
import type { Period, SportFilter } from "../lib/stats.ts";
import { ChevronDownIcon } from "../components/Icons.tsx";

interface Props {
  sport: SportFilter;
  onSport: (s: SportFilter) => void;
  period: Period;
  onPeriod: (value: string) => void;
  years: number[];
  units: UnitSystem;
  onUnits: (u: UnitSystem) => void;
  /** Activity counts in the selected period, per group */
  counts: Record<SportGroup, number>;
  /** Groups that exist at all (all time) */
  available: SportGroup[];
}

/** One filter row above everything it scopes; sticky under the header. */
export function FilterBar({ sport, onSport, period, onPeriod, years, units, onUnits, counts, available }: Props) {
  // The bar wraps to two rows on mid-width screens; publish its real height so
  // scroll-padding-top (index.css) keeps focused content clear of it.
  const barRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--filter-h", `${el.offsetHeight}px`));
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--filter-h");
    };
  }, []);
  const periodId = useId();
  const options: SportFilter[] = ["all", ...SPORT_GROUPS.filter((g) => available.includes(g))];
  const total = SPORT_GROUPS.reduce((s, g) => s + counts[g], 0);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const idx = options.indexOf(sport);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? options.length - 1
          : (idx + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
    onSport(options[next]!);
    e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]")[next]?.focus();
  };

  const periodValue = period.kind === "rolling" ? "rolling" : period.kind === "all" ? "all" : String(period.year);

  return (
    <div
      ref={barRef}
      className="no-print z-20 sm:sticky sm:top-14 -mx-4 border-b border-line bg-page/85 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="radiogroup"
          aria-label="Sport"
          onKeyDown={onKeyDown}
          className="-mx-1 flex min-w-0 flex-1 basis-full gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] sm:basis-auto"
        >
          {options.map((o) => {
            const active = o === sport;
            const count = o === "all" ? total : counts[o];
            return (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                onClick={() => onSport(o)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  active ? "border-transparent bg-ink text-page" : "border-line bg-surface text-ink-2 hover:text-ink"
                }`}
              >
                {o !== "all" ? (
                  <span aria-hidden className="size-2 rounded-full" style={{ background: sportColorVar(o) }} />
                ) : null}
                {o === "all" ? "All" : SPORT_LABEL[o]}
                <span className={`tabular text-xs ${active ? "text-page/70" : "text-ink-3"}`}>{count}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={periodId} className="sr-only">
            Time period
          </label>
          <span className="relative inline-flex">
            <select
              id={periodId}
              value={periodValue}
              onChange={(e) => onPeriod(e.target.value)}
              className="w-full cursor-pointer appearance-none rounded-full border border-line bg-surface py-1.5 pl-3.5 pr-9 text-sm font-medium text-ink"
            >
              <option value="rolling">Last 12 months</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
              <option value="all">All time</option>
            </select>
            <ChevronDownIcon size={16} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-2" />
          </span>
          <SegmentedToggle
            label="Units"
            size="md"
            value={units}
            onChange={onUnits}
            options={[
              { value: "metric", label: "km", title: "Kilometres" },
              { value: "imperial", label: "mi", title: "Miles" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
