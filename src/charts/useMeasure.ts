import { useCallback, useState } from "react";

/** Width of an element, tracked with ResizeObserver. Use the returned callback ref. */
export function useMeasure<T extends HTMLElement>(): [(node: T | null) => (() => void) | void, number] {
  const [width, setWidth] = useState(0);
  const ref = useCallback((node: T | null) => {
    if (!node) return;
    const update = (w: number) => setWidth((prev) => (Math.abs(prev - w) >= 1 ? Math.floor(w) : prev));
    update(node.getBoundingClientRect().width);
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) update(entry.contentRect.width);
    });
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}
