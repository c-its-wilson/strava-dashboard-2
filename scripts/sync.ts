/**
 * Build public/data/training-data.json from Strava (or from the mock Strava server).
 *
 *   node scripts/sync.ts               mock data (the default, credentials are ignored)
 *   node scripts/sync.ts --real        real data from Strava (fails without credentials)
 *   ... --if-needed                    only sync when the file is missing, from the other
 *                                      source, an old format or more than a day old
 *                                      (used by `dev`, `dev:real`, `build`, `build:real`)
 *
 * Credentials (only read with --real) come from the environment or .env.local / .env:
 *   STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET, STRAVA_REFRESH_TOKEN
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { DATA_FILENAME, DATA_VERSION, type TrainingData } from "../src/types/training-data.ts";
import type { DetailedAthlete } from "../src/types/strava.ts";
import { buildTrainingData } from "./lib/build-training-data.ts";
import { loadEnvFiles, upsertEnvFile } from "./lib/env-file.ts";
import { checkTokens, listAllActivities, strava } from "./lib/strava-client.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_OUT_FILE = join(ROOT, "public", "data", DATA_FILENAME);
let OUT_FILE = DEFAULT_OUT_FILE;
const ENV_LOCAL = join(ROOT, ".env.local");
const DAY_MS = 86_400_000;
const IS_CI = process.env.GITHUB_ACTIONS === "true";

const log = (msg: string) => console.log(msg);

async function main() {
  const { values: args } = parseArgs({
    options: {
      real: { type: "boolean", default: false },
      "if-needed": { type: "boolean", default: false },
      // Write somewhere else (used by the e2e tests so they never touch real data).
      out: { type: "string" },
    },
  });

  if (args.out) OUT_FILE = resolve(args.out);

  const envFilesBefore = new Set(Object.keys(process.env));
  const loadedFiles = loadEnvFiles(ROOT);
  const creds = readCredentials();
  const refreshTokenFromFile = !envFilesBefore.has("STRAVA_REFRESH_TOKEN") && loadedFiles.length > 0;

  const useMock = !args.real;

  // Before the credentials check: fresh data needs no credentials (e.g. the
  // deploy workflow's Build step, after its Sync step has already run).
  if (args["if-needed"]) {
    const reason = needsSync(useMock ? "mock" : "strava");
    if (!reason) {
      log(`✓ Training data is fresh (${relative(ROOT, OUT_FILE)}), skipping sync.`);
      return;
    }
    log(`↻ Syncing: ${reason}.`);
  }

  if (args.real && typeof creds === "string") {
    fail(
      "--real needs all of STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET and STRAVA_REFRESH_TOKEN " +
        "(run `npm run strava:auth` to get the refresh token). Drop --real to use mock data.",
    );
  }

  const startedAt = new Date();
  let trainingData: TrainingData;
  let summary: string;

  if (useMock) {
    log("◌ Generating MOCK data via the mock Strava API (use --real for your Strava data).");
    ({ trainingData, summary } = await syncFromMock(startedAt));
  } else {
    if (typeof creds === "string") throw new Error("Strava credentials are missing");
    log("● Syncing from the Strava API…");
    try {
      ({ trainingData, summary } = await syncFromStrava(creds, startedAt, refreshTokenFromFile));
    } catch (err) {
      // In ensure-mode, recent real training data is better than failing the dev server.
      const existing = readExisting();
      // Only if the app can still read it: after a DATA_VERSION bump the old
      // file would just show "unexpected format".
      if (
        args["if-needed"] &&
        existing?.source === "strava" &&
        existing.version === DATA_VERSION &&
        ageMs(existing) < 7 * DAY_MS
      ) {
        warn(`Strava sync failed, keeping the existing training data from ${existing.generatedAt}: ${message(err)}`);
        return;
      }
      throw err;
    }
  }

  mkdirSync(dirname(OUT_FILE), { recursive: true });
  const json = JSON.stringify(trainingData);
  const tmp = `${OUT_FILE}.tmp`;
  writeFileSync(tmp, json);
  renameSync(tmp, OUT_FILE);
  log(summary);
  log(`✓ Wrote ${relative(ROOT, OUT_FILE)} (${(json.length / 1024).toFixed(0)} KB, ${trainingData.source} data).`);
}

type Credentials = { clientId: string; clientSecret: string; refreshToken: string };

function readCredentials(): Credentials | "none" | "partial" {
  const clientId = process.env.STRAVA_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim() ?? "";
  const refreshToken = process.env.STRAVA_REFRESH_TOKEN?.trim() ?? "";
  const set = [clientId, clientSecret, refreshToken].filter(Boolean).length;
  if (set === 0) return "none";
  if (set < 3) return "partial";
  return { clientId, clientSecret, refreshToken };
}

/** Returns a human reason to sync, or null when the existing training data is fine. */
function needsSync(source: TrainingData["source"]): string | null {
  const existing = readExisting();
  if (!existing) return "no training data yet";
  if (existing.version !== DATA_VERSION) return "training data format changed";
  if (existing.source !== source) return `switching from ${existing.source} data to ${source} data`;
  if (ageMs(existing) > DAY_MS) return "training data is more than a day old";
  return null;
}

function readExisting(): Pick<TrainingData, "version" | "source" | "generatedAt"> | null {
  if (!existsSync(OUT_FILE)) return null;
  try {
    const parsed = JSON.parse(readFileSync(OUT_FILE, "utf8")) as Partial<TrainingData>;
    if (typeof parsed.generatedAt !== "string" || (parsed.source !== "mock" && parsed.source !== "strava")) return null;
    return { version: parsed.version as typeof DATA_VERSION, source: parsed.source, generatedAt: parsed.generatedAt };
  } catch {
    return null;
  }
}

function ageMs(s: { generatedAt: string }): number {
  const t = Date.parse(s.generatedAt);
  return Number.isFinite(t) ? Date.now() - t : Number.POSITIVE_INFINITY;
}

function buildOptions(privacyKey: string) {
  const bool = (name: string, fallback: boolean) => {
    const v = process.env[name]?.trim().toLowerCase();
    if (!v) return fallback;
    if (["1", "true", "yes", "on"].includes(v)) return true;
    if (["0", "false", "no", "off"].includes(v)) return false;
    fail(`${name} must be true or false (got "${process.env[name]}")`);
  };
  const trimRaw = process.env.STRAVA_ROUTE_TRIM_METRES?.trim();
  const trim = trimRaw ? Number(trimRaw) : 300;
  if (!Number.isFinite(trim) || trim < 0) fail(`STRAVA_ROUTE_TRIM_METRES must be a number >= 0 (got "${trimRaw}")`);
  return {
    includeFollowersOnly: bool("STRAVA_INCLUDE_FOLLOWERS_ONLY", false),
    includeRoutes: bool("STRAVA_INCLUDE_ROUTES", true),
    routeTrimMetres: trim,
    privacyKey,
  };
}

/**
 * Refresh the access token, then fetch the athlete and every activity, all
 * with strava-v3. A rotated refresh token is handed to `onRotatedToken` before
 * anything else: the old one stops working at once, even if a later call fails.
 */
async function fetchFromStrava(creds: Credentials, onRotatedToken: (token: string) => void) {
  strava.config({ client_id: creds.clientId, client_secret: creds.clientSecret });
  const token = checkTokens(await strava.oauth.refreshToken(creds.refreshToken));
  if (token.refresh_token !== creds.refreshToken) onRotatedToken(token.refresh_token);

  const client = new strava.client(token.access_token);
  const athlete = (await client.athlete.get({})) as unknown as DetailedAthlete;
  const activities = await listAllActivities(client, log);
  return { athlete, activities };
}

async function syncFromStrava(creds: Credentials, now: Date, tokenFromFile: boolean) {
  const { athlete, activities } = await fetchFromStrava(creds, (token) => persistRotatedToken(token, tokenFromFile));
  const { trainingData, excluded } = buildTrainingData(athlete, activities, {
    source: "strava",
    generatedAt: now,
    ...buildOptions(creds.clientSecret),
  });
  return { trainingData, summary: describe(trainingData, excluded) };
}

let persistedToken: string | null = null;

function persistRotatedToken(token: string, fromFile: boolean) {
  if (token === persistedToken) return;
  persistedToken = token;
  if (IS_CI) {
    console.log(`::add-mask::${token}`);
    if (process.env.GH_TOKEN) {
      const res = spawnSync("gh", ["secret", "set", "STRAVA_REFRESH_TOKEN"], {
        input: token,
        stdio: ["pipe", "inherit", "inherit"],
      });
      if (res.status === 0) {
        log("↻ Strava rotated the refresh token; updated the STRAVA_REFRESH_TOKEN repository secret.");
        return;
      }
      warn("Strava rotated the refresh token but `gh secret set` failed.");
    }
    console.log(
      "::warning::Strava rotated the refresh token and it could not be saved. Add a GH_PAT secret (see README) " +
        "or run `npm run strava:auth` locally and update the STRAVA_REFRESH_TOKEN secret, otherwise the next sync will fail.",
    );
    return;
  }
  // Outside GitHub Actions, always save it: the old token is already invalid.
  upsertEnvFile(ENV_LOCAL, { STRAVA_REFRESH_TOKEN: token });
  if (fromFile) {
    log("↻ Strava rotated the refresh token; saved the new one to .env.local.");
  } else {
    warn(
      "Strava rotated the refresh token and the old one no longer works. The new token was saved to .env.local, " +
        "but STRAVA_REFRESH_TOKEN is also set in your environment and takes precedence - update or unset it there.",
    );
  }
}

async function syncFromMock(now: Date) {
  const [{ setupServer }, { generateMockData }, { createStravaHandlers, MOCK_CREDENTIALS }] = await Promise.all([
    import("msw/node"),
    import("./mock/generate.ts"),
    import("./mock/handlers.ts"),
  ]);
  const data = generateMockData({ endDate: now });
  const server = setupServer(...createStravaHandlers(data));
  server.listen({ onUnhandledFrame: "error" });
  try {
    const { athlete, activities } = await fetchFromStrava(MOCK_CREDENTIALS, () => {});
    const { trainingData, excluded } = buildTrainingData(athlete, activities, {
      source: "mock",
      generatedAt: now,
      ...buildOptions(MOCK_CREDENTIALS.clientSecret),
    });
    return { trainingData, summary: describe(trainingData, excluded) };
  } finally {
    server.close();
  }
}

function describe(trainingData: TrainingData, excluded: { private: number; followersOnly: number }) {
  const skipped: string[] = [];
  if (excluded.private) skipped.push(`${excluded.private} private`);
  if (excluded.followersOnly) skipped.push(`${excluded.followersOnly} followers-only`);
  return [
    `  athlete: ${trainingData.athlete.firstname} ${trainingData.athlete.lastname}`,
    `  activities: ${trainingData.activities.length}${skipped.length ? ` (skipped ${skipped.join(", ")})` : ""}`,
    `  gear: ${trainingData.gear.length}`,
  ].join("\n");
}

/**
 * A readable message for an error. Only ever the message: strava-v3's error
 * objects carry the request, including the client secret and refresh token, so
 * never log the error object itself.
 */
function message(err: unknown) {
  const status = (err as { statusCode?: unknown } | null)?.statusCode;
  if (status === 400 || status === 401) {
    return (
      `Strava rejected the request (HTTP ${status}). Re-run \`npm run strava:auth\` and approve every permission, ` +
      "and check STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET."
    );
  }
  if (status === 429) {
    return "Strava rate limit reached. The 15-minute window resets at :00/:15/:30/:45 and the daily limit at midnight UTC.";
  }
  return err instanceof Error ? err.message : String(err);
}

function warn(msg: string) {
  if (IS_CI) console.log(`::warning::${msg}`);
  else console.warn(`⚠ ${msg}`);
}

function fail(msg: string): never {
  if (IS_CI) console.log(`::error::${msg}`);
  console.error(`✗ ${msg}`);
  process.exit(1);
}

main().catch((err: unknown) => {
  fail(message(err));
});
