import { ArrowUpRightIcon } from "./Icons.tsx";

/**
 * Strava's brand guidelines require link-backs to read "View on Strava" and be
 * identifiable as a link (bold, underline or #FC5200). We use bold + underline.
 */
export function ViewOnStrava({ href, label }: { href: string | null; label?: string }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label ? `View ${label} on Strava (opens in a new tab)` : "View on Strava (opens in a new tab)"}
      className="strava-link inline-flex items-center gap-0.5 text-xs text-ink"
    >
      View on Strava
      <ArrowUpRightIcon size={12} />
    </a>
  );
}
