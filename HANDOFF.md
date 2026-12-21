# Handoff: where Training Log v2 is up to

_Last updated: 21 Dec 2026. Delete this file once the work is finished._

The app is built and works end to end with mock data. Stack, architecture, commands and gotchas are in `CLAUDE.md`; setup, config and deployment steps are in the README.

## Status

`npm run check` (typecheck, lint, Prettier, unit, e2e) passed on 21 Dec 2026: 124 unit tests, 33 browser tests passed, 1 skipped on purpose (offline test is desktop-only).

Two independent reviews are done. The first (17 Dec) confirmed 26 issues; the second (21 Dec) found 6 of those fixes incomplete and 15 new problems. All 21 are fixed, with tests. The biggest changes from the second pass:

- Route art and the "Latest outing" card are dev-server only. Production builds hide them and strip routes from the data file; deploy syncs without routes.
- Your name, photo and Strava links are dev-server only as well. The deployed site shows "My training" and its data file has no name, photo or Strava ids.
- Fixed a crash on the first real sync (`Cannot read properties of undefined (reading 'replace')`): the Strava client lost its default URLs.
- Privacy zones are offset from home by a secret fixed vector and are the same on every rebuild.
- The published timezone ignores private and followers-only activities.
- Offline mode works from the first visit, and from URLs with a query string.
- Real data older than 7 days is hidden even in a tab left open.

## What's left

1. **Connect real Strava data.** Never tested against the live API.
   - Needs a Strava subscription and an API app, with the callback domain set to `localhost`.
   - Follow "Connect your Strava account" in the README, then `npm run strava:auth`.
   - Things to watch:
     - the real `visibility` field,
     - gear fields (`retired` isn't in Strava's official schema),
     - whether the `timezone` field parses,
     - how routes look after privacy clipping (dev server only).
2. **Deploy.** Nothing has been pushed anywhere, and no git repo exists yet.
   1. `git init`, then commit.
   2. Create the GitHub repo and push.
   3. Set Pages → Source to GitHub Actions.
   4. Add the secrets (and optional variables). The README lists them, including the optional `GH_PAT`.

   The workflows' YAML (`deploy.yml`: nightly, on push to `main`, on demand; `ci.yml`: checks on PRs) has been validated but has never run on GitHub.

3. **Decide on the Strava policy grey area.** The 2026 API Policy (§2.3) says an athlete's data may be shown only to that athlete. This site publishes your own data publicly. Your call, or ask Strava. See the README section "Privacy and Strava's terms".
4. **Nice-to-haves, not started:**
   - True best efforts. These need one extra API request per activity, so they would need caching and attention to rate limits.
   - An "About" page.
   - Year-in-review sharing images.
