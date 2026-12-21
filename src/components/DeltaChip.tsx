import { formatNumber } from "../lib/format.ts";
import { TrendDownIcon, TrendUpIcon } from "./Icons.tsx";

/** Signed change vs a named period. Neutral colour: more volume isn't "good" or "bad". */
export function DeltaChip({ value, label, hideLabel = false }: { value: number; label: string; hideLabel?: boolean }) {
  const up = value >= 0;
  const pct = Math.abs(value) >= 10 ? ">999%" : `${formatNumber(Math.abs(value) * 100, 0)}%`;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-surface-3 px-2 py-0.5 text-xs font-medium text-ink">
      {up ? <TrendUpIcon size={14} /> : <TrendDownIcon size={14} />}
      <span>
        {up ? "+" : "−"}
        {pct}
      </span>
      <span className={hideLabel ? "sr-only" : "font-normal text-ink-2"}>{label}</span>
    </span>
  );
}
