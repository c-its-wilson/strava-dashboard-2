import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export interface TableData {
  caption: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  /** Column indexes that hold numbers (right-aligned, tabular figures) */
  numeric?: number[];
}

interface ChartCardProps {
  title: string;
  subtitle?: ReactNode;
  /** Extra controls rendered next to the chart/table toggle */
  actions?: ReactNode;
  legend?: ReactNode;
  table?: TableData;
  className?: string;
  children: ReactNode;
  id?: string;
}

/**
 * Card wrapper for every chart. Each chart has a table-view twin so no value
 * is only reachable by hovering (and colour is never the only channel).
 */
export function ChartCard({ title, subtitle, actions, legend, table, className = "", children, id }: ChartCardProps) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const headingId = useId();
  return (
    <section id={id} aria-labelledby={headingId} className={`card fade-up flex min-w-0 flex-col p-4 sm:p-5 ${className}`}>
      <header className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id={headingId} className="text-base font-semibold tracking-tight text-ink">
            {title}
          </h2>
          {subtitle ? <p className="mt-0.5 text-sm text-ink-2">{subtitle}</p> : null}
        </div>
        <div className="flex items-center gap-2">
          {actions}
          {table ? (
            <SegmentedToggle
              label={`${title} view`}
              value={view}
              onChange={setView}
              options={[
                { value: "chart", label: "Chart" },
                { value: "table", label: "Table" },
              ]}
            />
          ) : null}
        </div>
      </header>
      {legend && view === "chart" ? <div className="mb-2">{legend}</div> : null}
      <div className="min-w-0 flex-1">{view === "chart" || !table ? children : <DataTable data={table} />}</div>
    </section>
  );
}

export function DataTable({ data }: { data: TableData }) {
  const numeric = new Set(data.numeric ?? []);
  return (
    <div
      className="max-h-[22rem] overflow-auto rounded-lg border border-line"
      tabIndex={0}
      role="region"
      aria-label={data.caption}
    >
      <table className="tabular w-full border-collapse text-sm">
        <caption className="sr-only">{data.caption}</caption>
        <thead className="sticky top-0 bg-surface-2">
          <tr>
            {data.columns.map((c, i) => (
              <th
                key={c}
                scope="col"
                className={`px-3 py-2 font-medium text-ink-2 ${numeric.has(i) ? "text-right" : "text-left"}`}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, r) => (
            <tr key={r} className="border-t border-line">
              {row.map((cell, i) => (
                <td
                  key={i}
                  className={`px-3 py-1.5 ${numeric.has(i) ? "text-right" : "text-left"} ${i === 0 ? "text-ink" : "text-ink-2"}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface SegmentedToggleProps<T extends string> {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: ReactNode; title?: string }>;
  size?: "sm" | "md";
}

/** Radio-group style toggle (role=radiogroup with arrow-key support). */
export function SegmentedToggle<T extends string>({ label, value, onChange, options, size = "sm" }: SegmentedToggleProps<T>) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const idx = options.findIndex((o) => o.value === value);
    let next = idx;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + options.length) % options.length;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % options.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = options.length - 1;
    const opt = options[next];
    if (opt) {
      onChange(opt.value);
      const btn = e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]")[next];
      btn?.focus();
    }
  };
  const pad = size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm";
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="inline-flex shrink-0 rounded-full bg-surface-3 p-0.5"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`${pad} rounded-full font-medium transition-colors ${
              active ? "bg-surface text-ink shadow-sm" : "text-ink-2 hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Legend({ items }: { items: Array<{ label: string; color: string; shape?: "rect" | "line" }> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-label="Legend">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {it.shape === "line" ? (
            <span aria-hidden className="inline-block h-0.5 w-3.5 rounded-full" style={{ background: it.color }} />
          ) : (
            <span aria-hidden className="inline-block size-2.5 rounded-[3px]" style={{ background: it.color }} />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  );
}
