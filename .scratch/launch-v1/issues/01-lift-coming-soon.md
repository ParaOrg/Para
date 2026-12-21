# 01: Lift Coming soon on para.ph

Status: ready-for-agent (build now; it merges into `staging` only on the launch go, `../spec.md`, Launch day)
Type: task
Who: Opus

## What to build

The inverse of #1560, adapted to today's Worker. On `para.ph`, and every production host that shows Coming soon today, the map is served as on staging. Read #1439 too: it lifted Coming soon once, on 2026-12-10, and its notes on phones that installed the retiring worker still hold.

**Do not `git revert` #1560:** it predates `old-address.ts`, `STUDIO_HOSTS` and the para.ph move, so a revert would break the old address's redirects and open the editor's gate. Write the lift by hand.

**Goes:**

- `servePage`'s Coming soon swap (`workers/site/src/coming-soon.ts`) and `X-Robots-Tag: noindex` on pages.
- The retiring worker at `/sw.js` on para.ph, so the map's own offline worker is served there. `retiring-worker.ts` itself stays (below).
- The 404 on `/whats-new.json`.
- `public/coming-soon/`, its `_headers` rule and its build guards (`scripts/checks/build/content-policy.mjs`, `installable.mjs`), once nothing serves the page.

**Stays, because the para.ph move needs it:**

- `"run_worker_first": true` in `wrangler.jsonc`. `old-address.ts` must see every address on `www.para-commute.org`. The undo note in `workers/site/README.md` ("`run_worker_first` back to the paths the script needs") is out of date on this point; correct it.
- On the old address: the page redirects, `/data/` served with no redirect, `/sw.js`'s retiring worker and `/contribute/sw.js`'s (`retiring-contribute-worker.ts`). `retiring-worker.ts` stays because `www.para-commute.org/sw.js` still needs it. After the lift `isComingSoonHost` no longer covers that host, so the old address must answer `/sw.js` with the retiring worker on its own path (`old-address.ts` or `index.ts`), with a unit test.
- The editor's host gate: `/studio/` is served only on `STUDIO_HOSTS` (`para.ph`, and `www.para-commute.org` until PR 9), where Cloudflare Access guards it, and on Previews. Today the gate lives in `coming-soon.ts`; keep it in a module of its own so it survives the lift. Keep that gate free of any knowledge of `/contribute/`, so removing the page later is a one-line change.
- `/app` and `/app/*` redirecting to `/`.
- The contributor page's own switch (`workers/site/src/contributor-page-off.ts`, ADR 0019): on the production site `/contribute/` keeps redirecting to `/` and `/contribute/sw.js` keeps its retiring worker, and the public map keeps drawing no App tabs there (`src/app/public-map/contributor-page-hosts.ts`). It is decided by host apart from Coming soon (`workers/site/src/hosts.ts`), so the lift leaves it as it is; keep `hosts.ts` when `isComingSoonHost` goes.

**Also changes:**

- `scripts/watch/checks.mjs`: production expects the map's page, and fails on Coming soon. (`scripts/watch/watch.mjs` names no Coming soon on `staging` today; check it again when building.)
- The header comments of `wrangler.jsonc` ("On the production site it answers every page … with Coming soon") and `workers/site/src/index.ts` ("with Coming soon in the map's place on the production site").
- `tests/e2e/README.md`, the `retire-pwa-test` line ("its tab reloads onto Coming soon").
- `tests/unit/fixtures/run-worker-first.mjs` and `tests/unit/site-signboards-test.mjs` read `run_worker_first`. They need no change while it stays `true`; check them if it changes.
- `workers/site/README.md`: the Coming soon section (lines 12 to 47), including lines 39 to 41, which say the studio's Public map panel shows Coming soon on production (after the lift it shows the map), and line 82's list of the hosts the old-address rule leaves untouched.
- `public/robots.txt`: its comment; it keeps disallowing nothing.
- `tests/e2e/retire-pwa-test.mjs` and the unit tests `site-coming-soon`, `site-worker`, `site-retiring-worker`, `watch-checks`.
- `docs/operations.md` (the `para.ph` line and the runbooks that say "Coming soon").
- `.github/workflows/watch.yml`'s comment, if it names Coming soon, goes in a pull request of its own (`.github/` merges alone).

## Acceptance checks

- Unit tests: on `para.ph` and an unlisted production name, `/` answers the map with no `noindex`; `/sw.js` is the built worker; `/studio/` is served only on `STUDIO_HOSTS` and Previews; the old address behaves exactly as before.
- `retire-pwa-test` proves a phone that holds the retiring worker gets the map and its real worker back.
- The public page's shared chunk is unchanged, or the PR says why.
- The PR stays a draft, or is marked "do not merge", until the owner's go.

## Comments
