/** Column with a rounded data-end (top) and a square baseline. */
export function columnPath(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0 || w <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  return [
    `M${x},${y + h}`,
    `V${y + rr}`,
    `Q${x},${y} ${x + rr},${y}`,
    `H${x + w - rr}`,
    `Q${x + w},${y} ${x + w},${y + rr}`,
    `V${y + h}`,
    "Z",
  ].join("");
}

/** Pick roughly `target` evenly spaced indexes out of `n` (always includes the last). */
export function sparseIndexes(n: number, target: number): Set<number> {
  const out = new Set<number>();
  if (n <= 0) return out;
  const step = Math.max(1, Math.ceil(n / Math.max(1, target)));
  for (let i = n - 1; i >= 0; i -= step) out.add(i);
  return out;
}
