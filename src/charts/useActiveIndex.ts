import { useCallback, useState, type KeyboardEvent } from "react";

interface Options {
  /** Grid charts: arrow left/right move by a column of this many items, up/down by one. */
  columns?: number;
  /** Keyboard navigation is clamped to [min, max] (e.g. skip padding cells). */
  min?: number;
  max?: number;
}

/**
 * Shared hover/focus state for charts: pointer sets the active mark, arrow
 * keys move it while the chart has focus, Escape clears it. One tab stop per
 * chart instead of one per bar.
 */
export function useActiveIndex(count: number, opts: Options = {}) {
  const [active, setActive] = useState<number | null>(null);
  const { columns } = opts;
  const lo = Math.max(0, opts.min ?? 0);
  const hi = Math.min(count - 1, opts.max ?? count - 1);

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (count === 0 || hi < lo) return;
      const clamp = (n: number) => Math.max(lo, Math.min(hi, n));
      const cur = active;
      let next: number;
      switch (e.key) {
        case "ArrowRight":
          next = cur === null ? lo : clamp(cur + (columns ?? 1));
          break;
        case "ArrowLeft":
          next = cur === null ? hi : clamp(cur - (columns ?? 1));
          break;
        case "ArrowDown":
          if (!columns) return;
          next = cur === null ? lo : clamp(cur + 1);
          break;
        case "ArrowUp":
          if (!columns) return;
          next = cur === null ? hi : clamp(cur - 1);
          break;
        case "Home":
          next = lo;
          break;
        case "End":
          next = hi;
          break;
        case "Escape":
          setActive(null);
          return;
        default:
          return;
      }
      e.preventDefault();
      setActive(next);
    },
    [active, count, columns, lo, hi],
  );

  // Data can shrink under an active index (e.g. when a filter changes).
  const clampedActive = active !== null && active < count ? active : null;
  return {
    active: clampedActive,
    setActive,
    focusProps: {
      tabIndex: 0,
      onKeyDown,
      onBlur: () => setActive(null),
    },
  };
}
