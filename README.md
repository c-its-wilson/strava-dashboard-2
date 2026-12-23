# Training Log

A personal training dashboard built from Strava data. It's a static site (Vite + React + TypeScript) on GitHub Pages, rebuilt every night by GitHub Actions.

This is version 2, rewritten from scratch by Claude in 2026. Version 1 (2022) called Strava on every visit and was hosted on Vercel.

```sh
npm install
npm run dev        # http://localhost:5173 with generated mock data
npm run dev:real   # the same with your real Strava data (needs credentials, see below)
```

Needs Node 22.22+, 24 or 26+. `.nvmrc` pins 24, matching GitHub Actions. Odd-numbered releases (23, 25) aren't supported: some dev tools refuse to install on them.

## How it works

```text
Strava API ──(Node script, build time)──▶ public/data/training-data.json ──▶ static React app
            scripts/sync.ts                 slim, privacy-filtered        (GitHub Pages)
```

- **No secrets in the browser.** `npm run sync` runs in Node (locally or in GitHub Actions) and writes one JSON file. The site only loads that file and never calls Strava, so it opens instantly and visitors cost no API calls.
- **Mock data runs the real code.** By default the sync starts an in-process mock Strava API ([MSW](https://mswjs.io)) and runs the same client, paging, token refresh and data-building code against it. The site shows a "Demo data" badge. The `:real` scripts (`--real`) use Strava instead.
- **Offline and installable.** A service worker caches the app and the last training data (network-first, entries expire after 7 days), and the site can be installed on a phone. Hashed assets are cached forever.

## Connect your Strava account

1. **Create an API application** at <https://www.strava.com/settings/api> and set _Authorization Callback Domain_ to `localhost`. Since 2026 the API needs an active Strava subscription. New apps start in "Single Player Mode" (your own data only), which is all this needs.
2. **Add the app's keys:** `cp .env.example .env.local`, then fill in `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET`. `.env.local` is git-ignored.
3. **Authorise once:** `npm run strava:auth`, open the printed link and click _Authorize_. The script catches the redirect on `http://127.0.0.1:8723` and saves `STRAVA_REFRESH_TOKEN` to `.env.local`.
   - It asks for `read`, `profile:read_all` (shoes and bikes) and `activity:read`.
   - It deliberately doesn't ask for `activity:read_all`, so "Only You" activities never reach the site.
4. **Run it:** `npm run dev:real`. Plain `npm run dev` always uses mock data.

Strava sometimes rotates the refresh token, and the old one stops working at once. The sync saves the new one to `.env.local`. Each machine should run `npm run strava:auth` itself rather than copy another machine's `.env.local`: if two machines share a token, the first rotation breaks the other one.

## Deploy to GitHub Pages

1. Push to a GitHub repository whose default branch is `master`.
2. **Settings → Pages → Source:** GitHub Actions.
3. **Settings → Secrets and variables → Actions**, add these repository secrets:
   - `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, and `STRAVA_REFRESH_TOKEN` (from your `.env.local`).
   - _Recommended:_ `GH_PAT`, a fine-grained personal access token limited to this repository with **Secrets: Read and write** (Metadata: Read-only is added automatically) and nothing else. If Strava rotates the refresh token during a nightly build, the workflow uses it to update the `STRAVA_REFRESH_TOKEN` secret. Without it, the build logs a warning and you have to run `npm run strava:auth` and update the secret by hand. The token expires on the date you pick, so note it somewhere.
4. _Optional:_ on the **Variables** tab of the same page, `STRAVA_INCLUDE_FOLLOWERS_ONLY` (see Configuration).
5. Push to `master`, or run the workflow from the Actions tab.

[`deploy.yml`](.github/workflows/deploy.yml) runs on every push to `master`, at 04:17 UTC every night, and on demand. It syncs your real data without route shapes, runs the unit tests, builds with the right base path (`/<repo>/`) and publishes.

[`ci.yml`](.github/workflows/ci.yml) runs typecheck, lint, unit and browser tests on pull requests and on pushes to other branches.

- Pages on a **public** repo is free. A private repo needs a paid GitHub plan.
- GitHub disables scheduled workflows in public repos after **60 days without repository activity**. If the nightly refresh stops, re-enable it in the Actions tab.

## Commands

| Command               | What it does                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm run dev`         | Dev server with mock data. Syncs first if the data is missing, real, in an old format or over a day old.        |
| `npm run dev:real`    | Dev server with real Strava data. Syncs first if the data is missing, mock, in an old format or over a day old. |
| `npm run build`       | Production build into `dist/` with mock data. `BASE_PATH=/repo/` builds for a sub-path.                         |
| `npm run build:real`  | Production build with real data (used by the deploy workflow).                                                  |
| `npm run preview`     | Serve the production build. Use the same `BASE_PATH` as the build, or the page is blank.                        |
| `npm run sync`        | Rebuild the training data from mock data.                                                                       |
| `npm run sync:real`   | Rebuild the training data from Strava.                                                                          |
| `npm run strava:auth` | One-time Strava authorisation (see above).                                                                      |
| `npm test`            | Unit tests (Vitest).                                                                                            |
| `npm run test:e2e`    | Browser tests (Playwright: desktop and Pixel 7, axe accessibility scan, offline check) on their own mock build. |
| `npm run check`       | Everything: typecheck, lint, Prettier, unit and browser tests.                                                  |

Run `npx playwright install chromium` once per machine before the browser tests. They build their own mock site in `.e2e-dist/` and never touch your real data.

## Configuration

**Environment variables** go in `.env.local` locally. In GitHub Actions the credentials are secrets and the optional settings are repository variables. Only the Node sync script reads them. Never give them a `VITE_` prefix: that would publish them in the site's JavaScript.

| Variable                                                             | Default |                                                                                                                |
| -------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| `STRAVA_CLIENT_ID` / `STRAVA_CLIENT_SECRET` / `STRAVA_REFRESH_TOKEN` | –       | Credentials. All three are needed for `--real`; mock data ignores them.                                        |
| `STRAVA_INCLUDE_FOLLOWERS_ONLY`                                      | `false` | Also publish activities whose visibility is _Followers_.                                                       |
| `STRAVA_INCLUDE_ROUTES`                                              | `true`  | Include simplified route shapes for "Route art" on the local dev server. Production builds never contain them. |
| `STRAVA_ROUTE_TRIM_METRES`                                           | `300`   | Minimum distance in metres cut from each route around its start and finish (see Privacy). `0` disables.        |

**Site settings** are in [`src/site.config.ts`](src/site.config.ts): the title (Strava's brand rules don't allow "Strava" in it), the footer source link, the name shown on the deployed site, and shoe lifespan.

**Content:** journal entries are in [`src/content/journal.ts`](src/content/journal.ts) (newest at the top). The About page is [`src/pages/About.tsx`](src/pages/About.tsx).

## Privacy and Strava's terms

Read Strava's [API Agreement](https://www.strava.com/legal/api) and [API Policy](https://www.strava.com/legal/api_policy) yourself. This project is built to stay within them.

**Which activities.** Only "Everyone" activities by default. "Only You" activities are never requested, and followers-only ones are dropped unless you opt in.

**No locations.** Start and end coordinates are dropped. Route shapes ("Route art" and the "Latest outing" card) only appear on the local dev server: every production build, including the deployed site and `npm run preview`, strips them, and the deploy workflow doesn't fetch them. The switch is `showRouteArt` in `site.config.ts`.

**No identity on the deployed site.** Your name, profile photo and "View on Strava" links are dev-server only too (`showIdentity`). The deployed site shows `publicName` ("My training"), and the build removes your name, photo, athlete id and real activity ids from the data file (activities are renumbered). Your Strava bio, city, country and join date are still published, so check your bio doesn't name you if that matters. The footer and About page link to `sourceUrl`, your GitHub profile by default: set it to `null` if that shouldn't be public.

**Route privacy zones (dev server).** Every part of a route near its start and finish is cut out, including laps that pass your door again. Each zone is centred on a point moved 100–200 m from the real start or finish by a secret fixed offset (derived from your Strava client secret), and its radius is at least `STRAVA_ROUTE_TRIM_METRES` + 200 m plus a fixed per-activity extra of up to 200 m. So the cut edges circle the offset point rather than home, and every rebuild makes the same cut. Routes are simplified line art, with no map.

**Nothing is stored.** The training data is git-ignored and rebuilt from scratch every night, so activities deleted on Strava disappear within a day. Strava caps caching at 7 days and requires deletions to show within 48 hours. If the nightly sync stops (an expired token, or GitHub pausing the schedule), the site hides real data more than 7 days old and shows an "out of date" message, including in tabs left open. Hiding isn't deleting: the published `data/training-data.json` stays downloadable until a later deploy replaces it. If you can't fix the sync within 7 days, unpublish the site (**Settings → Pages**) or disable the workflow and delete the Pages deployment.

**Attribution.** The footer reads "Powered by Strava". Activity links on the dev server read "View on Strava". Garmin device names are shown where Garmin recorded the data, per Garmin's attribution rules. Orange isn't the site's brand colour.

**Showing your own data publicly.** The 2026 policy says an athlete's data may be shown only to that athlete (§2.3). A public page of your own data relies on your consent to show it. If in doubt, contact Strava's developer team (the address is in the API Agreement, §2.2).

**No AI.** The policy forbids feeding Strava data to AI tools (§5.3). Don't paste your real training data into a chatbot.

## Search engines and AI crawlers

The site asks not to be indexed or used for AI. Well-behaved crawlers respect that, but nothing can force them.

- **Every page** has `<meta name="robots" content="noindex, nofollow, …">`, which keeps it out of search results, including AI answers in Search. It works at any URL.
- **[`public/robots.txt`](public/robots.txt)** blocks AI crawlers (`GPTBot`, `OAI-SearchBot`, `Google-Extended`, `CCBot` and the `__usage_ai-training` token) and keeps every crawler off the raw `/data/` file. Search engines may still fetch pages, because they need to read the `noindex` tag.
- **robots.txt only counts at the root of a domain.** On a project site (`https://<user>.github.io/<repo>/`) crawlers ignore this copy. Use a custom domain, or copy the rules into your `<user>.github.io` repository with paths prefixed by `/<repo>/`. Until then only the meta tag applies: it keeps the site out of search but can't opt it out of AI training.
- OpenAI says `ChatGPT-User` visits made when someone asks ChatGPT to open a page may not follow robots.txt.

## Project layout

```text
scripts/
  sync.ts                     build the training data (real or mock)
  strava-auth.ts              one-time OAuth helper
  lib/strava-client.ts        strava-v3 setup + paging through all activities
  lib/build-training-data.ts  privacy filtering, route trimming and simplifying
  lib/publish-training-data.ts  strips routes and identity from production builds
  mock/                       deterministic mock data + MSW mock Strava API
src/
  lib/          pure logic: stats, dates, units, polyline, dashboard model
  charts/       hand-built SVG charts (d3-scale/d3-shape) with keyboard and table views
  sections/     dashboard sections
  pages/        Dashboard, Journal, About, 404 (hash routing, so Pages needs no 404 workaround)
  content/      journal entries
tests/unit/     Vitest (runs in America/Los_Angeles to catch timezone bugs)
tests/e2e/      Playwright
```

**Stack:** Vite 8, React 19, TypeScript 6, Tailwind CSS 4, React Router 8, TanStack Query 5, d3-scale/d3-shape, vite-plugin-pwa. Tests use Vitest 5, MSW 3 and Playwright. TypeScript stays on 6.x until typescript-eslint supports 7.

## Ideas

- Year-in-review share images.
- Strava's own best efforts (fastest 1K, mile, 5K… inside any run). They need one API request per run, so they'd need a cache that respects Strava's 7-day limit and its rate limits (100 reads per 15 minutes, 1,000 a day).
