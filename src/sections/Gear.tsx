import { formatDistance, type UnitSystem } from "../lib/format.ts";
import { siteConfig } from "../site.config.ts";
import type { TrainingGear } from "../types/training-data.ts";

interface Props {
  gear: TrainingGear[];
  units: UnitSystem;
}

/** Shoe mileage against a typical lifespan; bikes just show distance. */
export function Gear({ gear, units }: Props) {
  if (gear.length === 0) return null;
  const sorted = [...gear].sort(
    (a, b) => Number(a.retired) - Number(b.retired) || Number(b.primary) - Number(a.primary) || b.distance - a.distance,
  );
  const life = siteConfig.shoeLifeMetres;
  return (
    <section aria-labelledby="gear-title" className="card fade-up p-4 sm:p-5">
      <h2 id="gear-title" className="text-base font-semibold tracking-tight">
        Gear
      </h2>
      <p className="mt-0.5 text-sm text-ink-2">Shoes are measured against a {formatDistance(life, units)} lifespan</p>
      <ul className="mt-4 space-y-4">
        {sorted.map((g) => {
          const pct = g.kind === "shoe" ? Math.min(1, g.distance / life) : null;
          const worn = pct !== null && pct >= 1;
          return (
            <li key={g.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className={`min-w-0 truncate text-sm font-medium ${g.retired ? "text-ink-2" : ""}`}>
                  {g.name}
                  <span className="ml-2 text-xs font-normal text-ink-3">
                    {g.kind === "shoe" ? "Shoes" : "Bike"}
                    {g.primary ? " · default" : ""}
                    {g.retired ? " · retired" : ""}
                  </span>
                </p>
                <p className="tabular shrink-0 text-sm font-semibold">{formatDistance(g.distance, units)}</p>
              </div>
              {pct !== null ? (
                <div
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3"
                  role="meter"
                  aria-label={`${g.name} wear`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(pct * 100)}
                  aria-valuetext={`${Math.round((g.distance / life) * 100)}% of lifespan`}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct * 100}%`,
                      background: g.retired ? "var(--ink-3)" : worn ? "var(--bad)" : "var(--series-run)",
                    }}
                  />
                </div>
              ) : null}
              {worn && !g.retired ? (
                <p className="mt-1 text-xs text-bad">Past {formatDistance(life, units)} — time for a new pair?</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
