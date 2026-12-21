import { useMemo, type CSSProperties } from "react";
import { routePath } from "./helpers.ts";

interface Props {
  /** Encoded polyline segments */
  encoded: readonly string[];
  size?: number;
  strokeWidth?: number;
  color?: string;
  animate?: boolean;
  className?: string;
  /** Animation delay in ms (for staggered galleries) */
  delay?: number;
  style?: CSSProperties;
}

/** Route outline as pure line art: no map tiles, no coordinates on screen. */
export function RouteArt({
  encoded,
  size = 100,
  strokeWidth = 2,
  color = "currentColor",
  animate = true,
  className,
  delay = 0,
  style,
}: Props) {
  const d = useMemo(() => routePath(encoded, size, strokeWidth * 2), [encoded, size, strokeWidth]);
  if (!d) return null;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} style={style} aria-hidden focusable="false">
      <path
        d={d}
        pathLength={1}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className={animate ? "route-draw" : undefined}
        style={animate ? { animationDelay: `${delay}ms` } : undefined}
      />
    </svg>
  );
}
