# 01: Lift Coming soon on para.ph

Status: ready-for-agent (build now; it merges into `staging` only on the launch go, `../spec.md`, Launch day)
Type: task
Who: Opus

## What to build

The inverse of #1560, adapted to today's Worker. On `para.ph`, and every production host that shows Coming soon today, the map is served as on staging. Read #1439 too: it lifted Coming soon once, on 2026-12-10, and its notes on phones that installed the retiring worker still hold.

**Goes:**

- `servePage`'s Coming soon swap (`workers/site/src/coming-soon.ts`) and `X-Robots-Tag: noindex` on pages.
- The retiring worker at `/sw.js` on para.ph, so the map's own offline worker is served.
- The 404 on `/whats-new.json`.
- `public/coming-soon/`, its `_headers` rule and its build guards (`scripts/checks/build/content-policy.mjs`, `installable.mjs`), once nothing serves the page.

**Stays, because the para.ph move needs it:**

- `"run_worker_first": true` in `wrangler.jsonc`. `old-address.ts` must see every address on `www.para-commute.org`. The undo note in `workers/site/README.md` ("`run_worker_first` back to the paths the script needs") is out of date on this point; correct it.
- On the old address: the page redirects, `/data/` served with no redirect, `/sw.js`'s retiring worker and `/contribute/sw.js`'s (`retiring-contribute-worker.ts`).
- The editor's host gate: `/studio/` is served only on `STUDIO_HOSTS` (`para.ph`, and `www.para-commute.org` until PR 9), where Cloudflare Access guards it, and on Previews. Today the gate lives in `coming-soon.ts`; keep it in a module of its own so it survives the lift.
- `/app` and `/app/*` redirecting to `/`.
- `/contribute/` as it is, until the owner answers question 1 in `../spec.md`.

**Also changes:**

- `scripts/watch/checks.mjs`: production expects the map's page, and fails on Coming soon.
- `public/robots.txt`: its comment; it keeps disallowing nothing.
- `tests/e2e/retire-pwa-test.mjs` and the unit tests `site-coming-soon`, `site-worker`, `site-retiring-worker`, `watch-checks`.
- `workers/site/README.md`, `docs/operations.md` (the `para.ph` line and the runbooks that say "Coming soon").
- `.github/workflows/watch.yml`'s comment, if it names Coming soon, goes in a pull request of its own (`.github/` merges alone).

## Acceptance checks

- Unit tests: on `para.ph` and an unlisted production name, `/` answers the map with no `noindex`; `/sw.js` is the built worker; `/studio/` is served only on `STUDIO_HOSTS` and Previews; the old address behaves exactly as before.
- `retire-pwa-test` proves a phone that holds the retiring worker gets the map and its real worker back.
- The public page's shared chunk is unchanged, or the PR says why.
- The PR stays a draft, or is marked "do not merge", until the owner's go.

## Comments
