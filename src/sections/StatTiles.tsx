import type { ReactNode } from "react";
import { DeltaChip } from "../components/DeltaChip.tsx";
import { ClockIcon, FlameIcon, MountainIcon, RouteIcon } from "../components/Icons.tsx";
import { formatElevation, formatHours, formatNumber, type UnitSystem } from "../lib/format.ts";
import { delta, type Totals } from "../lib/stats.ts";

interface Props {
  current: Totals;
  previous: Totals | null;
  comparisonLabel: string | null;
  units: UnitSystem;
}

export function StatTiles({ current, previous, comparisonLabel, units }: Props) {
  const short = comparisonLabel;
  return (
    <div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Totals for the selected period">
        <Tile
          icon={<RouteIcon />}
          label="Activities"
          value={formatNumber(current.count)}
          change={previous ? delta(current.count, previous.count) : null}
          comparison={short}
        />
        <Tile
          icon={<ClockIcon />}
          label="Moving time"
          value={formatHours(current.movingTime)}
          change={previous ? delta(current.movingTime, previous.movingTime) : null}
          comparison={short}
        />
        <Tile
          icon={<MountainIcon />}
          label="Elevation gain"
          value={formatElevation(current.elevation, units)}
          change={previous ? delta(current.elevation, previous.elevation) : null}
          comparison={short}
        />
        <Tile
          icon={<FlameIcon />}
          label="Active days"
          value={formatNumber(current.activeDays)}
          change={previous ? delta(current.activeDays, previous.activeDays) : null}
          comparison={short}
        />
      </ul>
      {previous && comparisonLabel ? <p className="mt-2 text-xs text-ink-3">Changes are {comparisonLabel}.</p> : null}
    </div>
  );
}

function Tile({
  icon,
  label,
  value,
  change,
  comparison,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  change: number | null;
  comparison: string | null;
}) {
  return (
    <li className="card fade-up flex flex-col gap-2 p-4">
      <div className="flex items-center gap-2 text-ink-3">
        {icon}
        <span className="text-sm text-ink-2">{label}</span>
      </div>
      <p className="text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
      {change !== null && comparison ? (
        <div>
          <DeltaChip value={change} label={comparison} hideLabel />
        </div>
      ) : null}
    </li>
  );
}
