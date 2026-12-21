# Training Log (v2)

A personal training dashboard built from Strava data. It's a static site (Vite + React + TypeScript), so it can be hosted for free on GitHub Pages.

It works out of the box with **generated mock data**. Add your Strava API credentials whenever you're ready and the `:real` scripts (`npm run dev:real`) pull your real activities through the same pipeline.

```
npm install
npm run dev        # http://localhost:5173 - mock data
npm run dev:real   # same, with your real Strava data (needs credentials)
```

Requires Node 22.22+, 24 or 26+ (`.nvmrc` pins 24, matching GitHub Actions). Odd-numbered releases (23, 25) are not supported: some dev tools refuse to install on them.

---

## How it works

```
Strava API ──(Node script, build time)──▶ public/data/training-data.json ──▶ static React app
            scripts/sync.ts                 slim, privacy-filtered        (GitHub Pages)
```

- **No secrets in the browser.** The site never calls Strava. `npm run sync` runs in Node (locally or in GitHub Actions) and writes one JSON file of training data. The site just loads that file, which is why it opens instantly rather than paging through the API on every visit like v1 did.
- **Mock mode runs the real code.** By default `sync` starts an in-process mock Strava API ([MSW](https://mswjs.io)) and runs the same client, pagination, token refresh and data-building code against it. The UI can't tell the difference, except for a "Demo data" badge. Pass `--real` (the `:real` scripts) to use Strava.
- **Caching.**
  - The training data is built once a day, so visitors cost zero API calls.
  - Hashed assets are cached forever.
  - A service worker (PWA) precaches the app shell and serves the last training data offline (network-first, entries expire after 7 days).
  - The site is installable on phones.

## Connect your Strava account

1. **Create an API application** at <https://www.strava.com/settings/api>.
   - Set _Authorization Callback Domain_ to `localhost`.
   - Since 2026 Strava requires an active subscription to use the API. New apps start in "Single Player Mode", which is exactly what this needs: your own data only.
2. **Add the app's keys**:
   ```
   cp .env.example .env.local
   ```
   Fill in `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET`. `.env.local` is git-ignored.
3. **Authorise once**:
   ```
   npm run strava:auth
   ```
   Open the printed link and click _Authorize_. The script catches the redirect on `http://127.0.0.1:8723` and saves `STRAVA_REFRESH_TOKEN` to `.env.local`.
   - It asks for `read`, `profile:read_all` (shoes/bikes) and `activity:read`.
   - It deliberately does **not** ask for `activity:read_all`, so "Only You" activities and privacy-zone data never reach the site.
4. **Run it**: `npm run dev:real`. Plain `npm run dev` always uses mock data, so you only see real data when you ask for it.

Strava can rotate the refresh token. When it does, the old one stops working immediately. The sync saves the new one back to `.env.local` for you.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository. The default branch must be `main`.
2. **Settings → Pages → Source: GitHub Actions.**
3. **Settings → Secrets and variables → Actions → New repository secret**, add:
   - `STRAVA_CLIENT_ID`
   - `STRAVA_CLIENT_SECRET`
   - `STRAVA_REFRESH_TOKEN` (from your `.env.local`)
   - _Optional but recommended:_ `GH_PAT`, a fine-grained personal access token for this repo with **Secrets: read and write**.
     - If Strava rotates the refresh token during a nightly build, the workflow uses it to update `STRAVA_REFRESH_TOKEN`.
     - Without it, the build logs a warning and you'd need to re-run `npm run strava:auth` and update the secret by hand.
4. _Optional:_ under **Variables** (same page, next tab), `STRAVA_INCLUDE_FOLLOWERS_ONLY` (see Configuration). It's the only optional setting passed to the deploy build.
5. Push to `main`, or run the workflow from the Actions tab.

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds on every push to `main`, at 04:17 UTC every night, and on demand. Each run:

1. Syncs your real data (`npm run sync:real`, which fails if the secrets aren't set), without route shapes.
2. Runs the unit tests.
3. Builds with the right base path (`/<repo>/`).
4. Publishes.

Notes:

- Pages on a **public** repo is free. A private repo needs a paid GitHub plan.
- GitHub disables scheduled workflows in public repos after **60 days without repository activity**. If the nightly refresh stops, re-enable it in the Actions tab.
- [`ci.yml`](.github/workflows/ci.yml) runs typecheck, lint, unit and browser tests on pull requests.

## Commands

| Command               | What it does                                                                                                                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`         | Dev server with mock data. Syncs first if needed: no training data yet, real data on disk, old format, or data over a day old.                                                                                                      |
| `npm run dev:real`    | Dev server with real Strava data (needs credentials). Syncs first if needed: no training data yet, mock data on disk, old format, or data over a day old.                                                                           |
| `npm run build`       | Production build into `dist/`. Set `BASE_PATH=/repo/` for a sub-path. Route shapes are stripped from the built data file.                                                                                                           |
| `npm run build:real`  | Production build with real data (used by the deploy workflow).                                                                                                                                                                      |
| `npm run preview`     | Serve the production build locally. Use the same `BASE_PATH` as the build (e.g. `BASE_PATH=/repo/ npm run preview`), or the page is blank.                                                                                          |
| `npm run sync`        | Rebuild the training data with mock data.                                                                                                                                                                                           |
| `npm run sync:real`   | Rebuild the training data from Strava.                                                                                                                                                                                              |
| `npm run strava:auth` | One-time Strava authorisation (see above).                                                                                                                                                                                          |
| `npm test`            | Unit tests (Vitest).                                                                                                                                                                                                                |
| `npm run test:e2e`    | Browser tests (Playwright, desktop + Pixel 7, axe accessibility scan, offline check). They use their own mock-data build in `.e2e-dist/`, so they never touch your real data. Run `npx playwright install chromium` the first time. |
| `npm run check`       | Everything: typecheck, lint, Prettier, unit, e2e (the e2e step makes its own production build).                                                                                                                                     |

## Configuration

**Environment** (`.env.local` locally; in GitHub Actions the credentials are secrets and the optional settings are repository variables, see Deploy). Only the Node sync script reads these. Never give them a `VITE_` prefix: that would publish them in the site's JavaScript.

| Variable                                                             | Default |                                                                                                                                                      |
| -------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `STRAVA_CLIENT_ID` / `STRAVA_CLIENT_SECRET` / `STRAVA_REFRESH_TOKEN` | –       | Credentials. All three are needed for `--real`; mock data ignores them.                                                                              |
| `STRAVA_INCLUDE_FOLLOWERS_ONLY`                                      | `false` | Also publish activities whose visibility is _Followers_.                                                                                             |
| `STRAVA_INCLUDE_ROUTES`                                              | `true`  | Include simplified route shapes for the "Route art" section on the local dev server. Production builds never contain them (see Privacy).             |
| `STRAVA_ROUTE_TRIM_METRES`                                           | `300`   | Minimum distance (metres) cut from each route around its start and finish. Zones are offset and enlarged on top of this (see Privacy). `0` disables. |

**Site** ([`src/site.config.ts`](src/site.config.ts)):

- `title`: Strava's brand rules don't allow "Strava" in the app name.
- `sourceUrl`: the footer link.
- Shoe lifespan.

**Journal** ([`src/content/journal.ts`](src/content/journal.ts)): the v1 blog posts, carried over. Add new entries at the top.

## Search engines and AI crawlers

The site asks not to be indexed or used for AI. This is a request: well-behaved crawlers respect it, but it can't force anyone.

- **Every page** has `<meta name="robots" content="noindex, nofollow, …">`.
  - Google and other search engines will leave the site out of their results, and that includes AI answers built into Search.
  - This works at any URL, including a GitHub Pages project site.
- **[`public/robots.txt`](public/robots.txt)** blocks AI crawlers completely:
  - OpenAI's `GPTBot` (training) and `OAI-SearchBot` (ChatGPT search)
  - `Google-Extended` (Gemini training; it doesn't affect Google Search)
  - Common Crawl's `CCBot`
  - the shared `__usage_ai-training` token Google plans to honour from 2027

  It also keeps every crawler away from the raw `/data/` file. Search engines are still allowed to fetch the pages. If they were blocked, they couldn't read the `noindex` tag, and the URL could still turn up in results.

- **robots.txt is only read at the root of a domain.**
  - On a project site like `https://<user>.github.io/<repo>/`, crawlers ignore the copy in this repo.
  - Either use a custom domain, or copy the rules into the root of your `<user>.github.io` repository with paths prefixed by `/<repo>/` (e.g. `Disallow: /<repo>/`).
  - Until then, only the meta tag applies. It keeps the site out of search but can't opt it out of AI training.
- **ChatGPT may still open the page when someone explicitly asks it to.** OpenAI says user-initiated `ChatGPT-User` visits may not follow robots.txt.

## Privacy and Strava's terms

Read Strava's [API Agreement](https://www.strava.com/legal/api) and [API Policy](https://www.strava.com/legal/api_policy) yourself. This project is built to stay on the right side of them:

- **Only "Everyone" activities by default.**
  - "Only You" activities are never requested.
  - Followers-only activities are dropped unless you opt in.
- **No coordinates are published.**
  - Start/end lat-lng are dropped.
  - Route shapes ("Route art" and the "Latest outing" card) only appear on the local dev server (`npm run dev`). Every production build, including the deployed site and `npm run preview`, strips them from the data file, and the deploy workflow syncs without them. The switch is `showRouteArt` in [`src/site.config.ts`](src/site.config.ts).
  - Your name, profile photo and "View on Strava" links (to your profile and activities) are dev-server only too (`showIdentity`). The deployed site shows `publicName` ("My training") instead, and the build removes your name, photo, athlete id and real activity ids from the data file (activities are renumbered), so the site doesn't link to your Strava account. Your Strava bio, city, country and join date are still shown and published; check your bio doesn't name you if that matters.
  - Locally, every part of a route near its start and finish is still cut out, including laps that pass back by your door. Each zone is centred on a point moved 100–200 m from the real start/finish by a secret fixed offset (derived from your Strava client secret), and covers at least `STRAVA_ROUTE_TRIM_METRES` + 200 m, with a fixed per-activity extra of up to 200 m. So the cut edges circle the offset point, not home, and every rebuild produces the same cut.
  - Routes are simplified, and there's no map, just line art.
- **Nothing is stored.**
  - The training data is regenerated from scratch every night and is git-ignored, so deletions on Strava disappear within a day while the nightly build runs.
  - The policy caps caching at 7 days and requires deletions to show within 48 hours. If the nightly sync stops (an expired token, or GitHub pausing the schedule), the site hides real data once it is more than 7 days old and shows an "out of date" message instead, including in tabs left open.
  - Hiding isn't deleting: the published `data/training-data.json` stays downloadable until a later deploy replaces it. If the sync stops and you can't fix it within 7 days, unpublish the site (**Settings → Pages**) or disable the workflow and delete the Pages deployment.
- **Attribution.**
  - The footer reads "Powered by Strava".
  - On the local dev server, activity links read "View on Strava". The deployed site has no Strava links (see above).
  - Garmin device names are shown where Garmin recorded the data, per Garmin's attribution rules.
  - Orange isn't the site's brand colour.
- **Grey area.** The 2026 policy says each athlete's data may be shown _only to that athlete_ (§2.3). A public page of your own data relies on you consenting to show it. If in doubt, contact Strava's developer team (the address is in the API Agreement, §2.2).
- **No AI.** The policy also forbids feeding Strava data to AI tools (§5.3). Don't paste your real training data into a chatbot.

## Project layout

```
scripts/
  sync.ts               build the training data (real or mock)
  strava-auth.ts        one-time OAuth helper
  lib/strava-client.ts  strava-v3 (npm) setup + paging through all activities
  lib/build-training-data.ts privacy filtering, route trimming/simplifying, slimming
  mock/                 deterministic mock data + MSW mock Strava API
src/
  lib/                  pure logic: stats, dates, units, polyline, dashboard model
  charts/               hand-built SVG charts (d3-scale/d3-shape), keyboard + table views
  sections/             dashboard sections
  pages/                Dashboard, Journal, 404 (hash routing, so Pages needs no 404 hack)
tests/unit/             Vitest (runs in America/Los_Angeles to catch timezone bugs)
tests/e2e/              Playwright
```

**Stack:**

- Vite 8, React 19, TypeScript 6, Tailwind CSS 4, React Router 8, TanStack Query 5.
- Vitest 5, MSW 3, Playwright, vite-plugin-pwa.
- TypeScript stays on 6.x because typescript-eslint doesn't support 7 yet.
