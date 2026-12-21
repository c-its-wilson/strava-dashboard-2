import type { ReactNode } from "react";

interface TooltipProps {
  /** Anchor position in px relative to the chart container */
  x: number;
  y: number;
  containerWidth: number;
  children: ReactNode;
}

/**
 * Lightweight positioned tooltip. Flips to the left of the anchor near the
 * right edge so it never overflows the card (important on phones).
 */
export function Tooltip({ x, y, containerWidth, children }: TooltipProps) {
  const width = Math.min(220, containerWidth - 8);
  const flip = x + 12 + width > containerWidth;
  const left = Math.min(Math.max(4, flip ? x - 12 - width : x + 12), Math.max(4, containerWidth - width - 4));
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute z-10 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-card"
      style={{ left, top: Math.max(0, y - 8), width, transform: "translateY(-100%)" }}
    >
      {children}
    </div>
  );
}

export function TooltipRow({
  color,
  value,
  label,
  shape = "line",
}: {
  color?: string;
  value: ReactNode;
  label: ReactNode;
  shape?: "line" | "rect";
}) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      {color ? (
        <span
          aria-hidden
          className={
            shape === "line" ? "inline-block h-0.5 w-3 shrink-0 rounded-full" : "inline-block size-2.5 shrink-0 rounded-[3px]"
          }
          style={{ background: color }}
        />
      ) : null}
      <span className="tabular font-semibold text-ink">{value}</span>
      <span className="truncate text-ink-2">{label}</span>
    </div>
  );
}
