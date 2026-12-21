# Training Log v2

Personal Strava training dashboard. Static site (Vite + React + TypeScript), deployed to GitHub Pages. The v1 it replaces is in `../strava1/dashboard-main`.

The README covers setup, configuration, deployment and Strava's terms in full.

## Commands

```
npm run dev         # dev server on :5173 with mock data (syncs first if needed)
npm run dev:real    # same with real Strava data (needs credentials in .env.local)
npm run check       # typecheck, lint, format:check, unit, e2e — run before calling work done
npm test            # unit only (Vitest)
npm run test:e2e    # Playwright; first time on a machine: npx playwright install chromium
npm run sync        # rebuild public/data/training-data.json from mock data (sync:real for Strava)
npm run format      # Prettier write
```

## Architecture

- `scripts/sync.ts` (Node, build time) writes `public/data/training-data.json`. By default it runs an in-process MSW mock of the Strava API through the same client code; only `--real` (the `:real` npm scripts, and deploy) calls the real API with the `STRAVA_*` credentials from `.env.local`.
- The browser only ever loads that JSON. It never calls Strava. Never give a secret a `VITE_` prefix.
- `scripts/lib/build-training-data.ts` does privacy filtering, route trimming and slimming. Strava API access uses the [`strava-v3`](https://www.npmjs.com/package/strava-v3) package directly (`strava.oauth.*`, `new strava.client(token).athlete.*`); prefer its calls over hand-written HTTP. `scripts/lib/strava-client.ts` only fixes its default-export typing and pages through all activities (the package returns one page per call). Keep `src/types/strava.ts`: strava-v3's types lack `visibility` and other fields we use. `.env` parsing uses Node's built-in `util.parseEnv`.
- strava-v3 puts the client secret and refresh token in the token request's URL, and its error objects carry the request. Only ever print `err.message` (see `message()` in sync.ts), never the error object.
- Route art and identity (name, photo, Strava profile/activity links and ids) are dev-server only. `siteConfig.showRouteArt` / `showIdentity` (`import.meta.env.DEV`) hide them in every production build; the `publish-training-data` Vite plugin (`scripts/lib/publish-training-data.ts`, using `src/lib/public-data.ts`) strips them from `<outDir>/data/training-data.json`; `deploy.yml` syncs with `STRAVA_INCLUDE_ROUTES=false`. Keep all of these. Any new field that identifies the athlete must be added to `toPublicData`.
- `src/lib/` is pure logic (stats, dates, units, polyline, dashboard model) and is where unit tests concentrate.
- `src/pages/` holds Dashboard, Journal, About and 404; journal entries live in `src/content/journal.ts`.
- `src/charts/` are hand-built SVG charts on d3-scale/d3-shape. Every chart needs a table view and keyboard navigation.
- Hash routing (React Router), so GitHub Pages needs no 404 workaround. Production builds run under a sub-path (`BASE_PATH=/<repo>/`); don't hard-code root-relative URLs.

## Rules

- **Never read or send real Strava data to an AI tool**, including a real `public/data/training-data.json` or any strava1 sample JSON. Strava API Policy §5.3. Mock data is fine. If `.env.local` exists, assume the training data is real and regenerate with `npm run sync` before inspecting it.
- **Bump `DATA_VERSION`** in `src/types/training-data.ts` whenever the training data shape changes. `--if-needed` syncs regenerate out-of-date training data from it.
- **Stay on TypeScript 6.0.x.** typescript-eslint doesn't support 7 yet.
- **Use the public npm registry.** The global `~/.npmrc` points at a private GitLab registry where installs fail; the project `.npmrc` overrides it. Keep the lockfile resolving to registry.npmjs.org only.
- **Don't run `npm audit fix --force`.** The 4 moderate advisories are build-time workbox deps from vite-plugin-pwa, and the forced fix downgrades the plugin.
- Unit tests run in `America/Los_Angeles` on purpose to catch timezone bugs. "Today" means the athlete's timezone, not the viewer's.
- E2E builds its own mock site in `.e2e-dist/` and never touches `public/data` or `dist/`.
- Mock routes that are loops render as open arcs. That's the start/finish privacy cut working, not a bug.
- Privacy zones are deterministic: centre offset and per-activity radius come from an HMAC of the privacy key (the Strava client secret). Never reintroduce per-run randomness: nightly rebuilds could be compared to narrow the zone down.
- Only data from published activities may reach the training data (e.g. `athlete.timezone` is taken from kept activities only).
- `public/data/*.json` and `.env*` are git-ignored and must stay that way (Strava caps caching at 7 days).
