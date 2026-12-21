/**
 * Strava API access via the `strava-v3` package (https://www.npmjs.com/package/strava-v3).
 *
 * Only two things live here:
 * - `strava`: the package, typed correctly (see below).
 * - `listAllActivities`: strava-v3 returns one page per call, so keep asking
 *   until an empty page (Strava documents that a page may be short even when
 *   it isn't the last).
 *
 * Our own types (src/types/strava.ts) are used for the results: strava-v3's
 * types lack fields we rely on, notably `visibility`.
 */
import stravaModule, { type Strava, type StravaClientInstance } from "strava-v3";
import type { SummaryActivity } from "../../src/types/strava.ts";

// strava-v3 is CommonJS but its .d.ts declares an ES default export, so under
// Node's ESM loader the default import is the module object itself. Accept both.
export const strava: Strava = (stravaModule as unknown as { default?: Strava }).default ?? (stravaModule as unknown as Strava);

/** Every activity visible to the client's token, newest first. */
export async function listAllActivities(
  client: StravaClientInstance,
  log: (msg: string) => void = () => {},
): Promise<SummaryActivity[]> {
  const byId = new Map<number, SummaryActivity>();
  for (let page = 1; ; page++) {
    const batch = (await client.athlete.listActivities({ page, per_page: 200 })) as unknown as SummaryActivity[];
    if (batch.length === 0) return [...byId.values()];
    // An activity added mid-sync shifts the pages; the Map drops the repeat.
    for (const a of batch) byId.set(a.id, a);
    log(`  page ${page}: ${batch.length} activities (total ${byId.size})`);
  }
}

/**
 * strava-v3 returns whatever the token endpoint sent. Check both tokens are
 * there before anything is saved: writing a missing refresh token would replace
 * the only working one (and the next sync would send "Bearer undefined").
 */
export function checkTokens<T>(token: T): T & { access_token: string; refresh_token: string } {
  const t = token as { access_token?: unknown; refresh_token?: unknown } | null;
  if (typeof t?.access_token !== "string" || !t.access_token || typeof t.refresh_token !== "string" || !t.refresh_token) {
    throw new Error(
      "Strava's token response didn't include both tokens, so nothing was saved. Try again; if it keeps happening, run `npm run strava:auth`.",
    );
  }
  return token as T & { access_token: string; refresh_token: string };
}
