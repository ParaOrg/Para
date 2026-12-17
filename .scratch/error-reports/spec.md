# Error reports: hearing about errors on commuters' phones

Written 2026-12-16, from ticket [ready-for-100k 08](../ready-for-100k/issues/08-phone-error-reports.md). The owner chose option **B, our own**: the app sends a short error note to Para's own Worker, which keeps a count and the latest examples. No Sentry, no new company, no new npm package.

## Why

A trackpad pinch on the owner's laptop broke the map for every Windows touchpad user, and nobody said so. Most commuters are on budget Android phones, where a map that fails to draw, a lost WebGL context or a card that throws is seen by the commuter and by no one else. The watch (ready-for-100k 04) sees the site, the tiles and the jobs from outside; it cannot see a phone.

What this will and won't catch: anything that throws, rejects, trips an error boundary, fails the map's style, loses WebGL and doesn't get it back, or leaves the map undrawn when its load clock runs out. A gesture that silently does nothing (the pinch bug's first symptom) throws nothing; only the blank map that followed it would show up, as a lost context or a map that never drew.

## The promise

A report never carries the commuter's location, the route or place they looked at, what they typed, or anything that identifies them or their phone. It carries only:

| Field                               | Example                                                                                                                | Where it comes from                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The page                            | `public-map`, `studio`, `contribute`                                                                                   | The page's own `main.tsx`                                                                     |
| What kind of failure                | `error`, `rejection`, `boundary`, `webgl-none`, `map-style`, `webgl-lost`, `map-timeout`                               | Which listener caught it                                                                      |
| The error                           | `TypeError`, its message cut to 300 characters, the stack cut to 12 frames and 2,000 characters                        | The error, scrubbed on the phone (below)                                                      |
| The app's version                   | `a1b2c3d`                                                                                                              | A new build constant, `__PARA_BUILD__`, the commit's short id                                 |
| Browser and system family           | `Chrome 131`, `Android 14`                                                                                             | Worked out by the Worker from the request's `User-Agent`, which is then dropped: never stored |
| Device class                        | pixel ratio 1, 1.5, 2 or 3; pointer coarse or fine; memory ≤2, 4 or ≥8 GB where the browser says; installed app or tab | Coarse buckets on the phone                                                                   |
| Graphics family (map failures only) | `Adreno`, `Mali`, `PowerVR`, `Intel`, `AMD`, `NVIDIA`, `Apple`, `SwiftShader`, `other`                                 | MapLibre's WebGL context, reduced to the family name                                          |
| How often in this visit, and when   | 3 times, first 41 s after the page opened                                                                              | The phone's own count                                                                         |

Never sent or kept: the address (beyond the path's page), coordinates, route, direction, place or hotspot ids, search text, the full user-agent string, the IP address (it reaches Cloudflare's rate limiter in memory only, as the route report's does, and is never stored or logged), the country, any account id, cookies or storage contents.

**The scrub, on the phone, before anything is queued** (`src/shared/utils/error-scrub.ts`, pure, and run again by the Worker, which never trusts the page):

- Every URL loses its query and fragment; a URL that is not this site's own `/assets/…` keeps only its origin.
- UUIDs become `<id>`; numbers with four or more decimals (a coordinate's shape) become `<n>`; runs of five or more digits become `<n>`; anything shaped like an email becomes `<email>`; text in quotes longer than 40 characters becomes `"…"`.
- Stack frames keep `file:line:col` for this site's own `/assets/` files and drop every other frame's path. A report whose top frame is a browser extension (`chrome-extension:`, `moz-extension:`, `safari-web-extension:`) is dropped whole: not ours.
- `Script error.` with no stack (a cross-origin script the browser hides) and `ResizeObserver loop …` (harmless) are dropped.

## Where it lives: a route on the site's Worker

`POST /api/errors` on the `para` Worker (`wrangler.jsonc`, `workers/site/`), beside `/api/report`. Not a new Worker.

- `/api/*` already runs the script first (`run_worker_first`), so the route costs one `if` in `workers/site/src/index.ts` and a new module, `workers/site/src/errors.ts`.
- Same origin as every page: no CORS, no new address, and every page's content policy already allows it (`connect-src 'self'`, `public/_headers`).
- `deploy.yml` already deploys it, with a Preview for `staging` and every pull request. No new workflow, token or secret to write to it.
- A new Worker would need its own subdomain, CORS, a change to three content policies, a deploy workflow and its own token, for no gain: a request costs the same on either.
- The handler is its own module and its own unit checks. `/api/report` keeps its code, its limiter and its answers unchanged.
- If the site ever moves to Vercel (ADR 0011, paused), `/api/errors` moves beside `/api/report`, and the storage below needs a token there instead of a binding. Noted, not planned for.

## Storage: Workers Analytics Engine

One dataset, `para_errors`, written by an `analytics_engine_datasets` binding, `ERRORS`. Previews (staging and branches) write to a second dataset, `para_errors_preview`, so production's counts hold only production.

| Option                        | Para uses it today  | Fit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Analytics Engine** (chosen) | No                  | Built for counting events. One `writeDataPoint` per note, not awaited, so the answer is not slowed. Counts by fingerprint are a `GROUP BY`; the latest examples are `ORDER BY timestamp DESC LIMIT 5`. Kept 3 months, then gone, with no clean-up job. Samples on its own under a flood, and still counts correctly (`SUM(_sample_interval)`). The dataset is made by the first write: nothing to create. Free: 100,000 data points written and 10,000 queries a day; Paid: 10 million and 1 million a month included. Cloudflare doesn't bill for it yet (pricing page, read 2026-12-16). |
| D1                            | No                  | Exact counts and SQL, but a schema and migrations to keep, three row writes a note (group, day, example), a clean-up cron for retention, and a read endpoint behind a secret of our own. More code for the same answer.                                                                                                                                                                                                                                                                                                                                                                    |
| KV                            | No                  | 1,000 writes a day on Free, and no safe way to count (last write wins).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| R2                            | Yes (tiles, backup) | An object store: counting would mean read-modify-write on a file per error, racing across phones.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Supabase                      | Yes                 | The public map must not talk to the database (ADR 0001), and the Worker's route there carries the route report's secret. Wrong place for anonymous noise.                                                                                                                                                                                                                                                                                                                                                                                                                                  |

**The data point** (`workers/site/src/error-point.ts`):

- `index1`: the fingerprint (the sampling key, so a flood of one error is sampled and a rare error never is).
- `blob1`–`blob16`: channel (`production`, `staging`, `preview`), page, kind, error name, message, stack, build, browser, browser major, OS, OS major, pixel ratio, pointer, memory, graphics family, installed or tab.
- `double1`: times it happened in the visit (capped at 50); `double2`: seconds from the page's opening to the first time; `double3`: the page's sampling weight (`1 / share`, below), so a sampled page still counts right.

**The fingerprint**, worked out by the Worker only (`workers/site/src/error-fingerprint.ts`): FNV-1a, 32 bits, as 8 hex characters, of `page | kind | name | message`, the message with every digit made `0` and every quoted string made `''`. Not the stack: minified names and line numbers change with every build, and one bug should stay one fingerprint across releases. The build is in the blobs, so a digest still says which builds it happened on.

## Abuse limits

Checked in this order, cheapest first, like `/api/report`:

1. **Method and route:** only `POST /api/errors`; anything else 405.
2. **Channel by host:** `www.para-commute.org` and `para.para-ph-info.workers.dev` are production, `staging-para.para-ph-info.workers.dev` is staging, any other `*-para.para-ph-info.workers.dev` is a preview. Any other host: 204 and nothing kept.
3. **Type:** `text/plain` (what `sendBeacon` sends for a string) or `application/json`; else 415.
4. **Same site:** a request whose `Sec-Fetch-Site` is present and is not `same-origin` is 403. Browsers set it and pages can't; a script elsewhere can't post as a commuter's phone.
5. **Bots:** a `User-Agent` that names itself a bot, crawler, spider or headless browser, or that is empty: 204 and nothing kept.
6. **Rate limit:** a second Rate Limiting binding, `ERROR_LIMIT`, 10 requests a minute per sender, keyed and forgotten as `REPORT_LIMIT` is. Past it, 429; the page never retries.
7. **Size:** a body over 8 KB is 413, checked from `content-length` and again from the bytes read.
8. **Shape:** `errorReportBatchSchema` (`src/shared/lib/error-report-schema.ts`, Zod, shared with the page): 1 to 5 notes, every field its length and one of its allowed values; anything else 400.
9. **Write:** each note scrubbed again, fingerprinted, and written. The answer is always 204 with no body.

A missing `ERRORS` binding (a preview made before the binding existed) answers 204 and keeps nothing.

**Cost, and the Workers plan.** Every report is one Worker request, counted with the tiles Worker's requests. On Workers Free that's 100,000 a day for the whole account, and past it the tiles stop for the day. On the phone, a visit sends at most 3 requests of up to 5 notes each, and most visits send none. Even so, an error that hits every visit could cost as many requests as there are visits. So:

- **With Workers Paid** (ready-for-100k 07, the owner's first click there): the public map reports from every visit (`share` 1). Recommended.
- **Without it:** the public map reports from a quarter of visits (`share` 0.25, drawn once per visit), the studio and the contributor page from all.
- **The emergency stop** that costs no Worker request at all: a WAF custom rule on the zone, `URI Path equals /api/errors` → Block, made ahead of time and left off. Turning it on stops every report within a minute, at Cloudflare's edge, before the Worker runs. The page drops what it can't send and carries on.

## The page's side

One small module, `src/shared/lib/error-reports.ts`, started by each page's `main.tsx` with its page name: `startErrorReports('public-map')`.

- **Off** in development (`import.meta.env.DEV`), and wherever the host is not one of the three channels above (`vite preview`, the browser suites, `localhost`). Nothing is listened to, nothing is sent.
- **Listens to** `window` `error` and `unhandledrejection`; and exports `reportError(error, kind)` for the rest:
  - `ErrorBoundary.componentDidCatch` (`src/shared/ui/error-boundary.tsx`): `boundary`. React 19 passes errors no boundary caught to `window`'s `error`, so those come through the listener.
  - The map's own failures (ticket 04): a map that could not be made (`webgl-none`), the style that failed with no fallback (`map-style`), a WebGL context lost and not restored within 10 seconds (`webgl-lost`), and the load clock running out with nothing drawn (`map-timeout`). A tile, glyph or sprite that didn't arrive is not reported: it's the phone's signal, not a bug, and today it only reaches the console (`map-errors.ts`).
- **Dedupes** per visit: the same kind, name and scrubbed message is one note whose count goes up. At most 10 different notes a visit.
- **Sends** with `navigator.sendBeacon` (a string, so `text/plain`, no preflight), falling back to `fetch` with `keepalive`. 5 seconds after the first note is queued, and again when the page is hidden (`visibilitychange` to hidden, and `pagehide`), whichever has notes waiting. At most 3 sends a visit, 5 notes each. Nothing is retried, and nothing is kept between visits.
- **Weighs** about 1 kB gzipped, and is in the page's first script, not loaded later. A common error after a release is a chunk that can no longer be fetched; a reporter that had to be fetched too would miss exactly that. It imports no Zod (the schema is `import type` only) and no user-agent parser (the Worker does that). The shared budget is 420 kB gzipped (`scripts/checks/build-weight.mjs`); ticket 03 measures what it adds, and asks the owner if it doesn't fit.
- **Sampling:** `share` per page in one constant (`ERROR_REPORT_SHARE`), drawn once per visit.

## Reading it: alarms and a weekly digest, as GitHub issues

No new screen. The watch (ready-for-100k 04, `watch.yml`, `scripts/watch/`) already tells the owner about trouble with GitHub issues, and the owner already gets those by email and on the GitHub app. A new hourly workflow, `error-reports.yml`, runs `scripts/watch/errors.mjs`, which reads `para_errors` through Analytics Engine's SQL API with a read-only token and keeps its issues with the watch's own `alerts.mjs` and `github.mjs`. Its own workflow rather than a step in `watch.yml`: the watch runs every 15 minutes and this needs once an hour, and the watch's job stays free of the token.

- **Hourly:** production only. An **error alarm** is one issue per fingerprint, labelled `alert` and `error-report`, kept by `alerts.mjs`'s rules (one issue a problem, edited not duplicated, reopened within a day). It opens when a fingerprint not seen in the last 7 days has 20 or more reports in the hour, or a known one has 5 times its hourly average over the last 7 days and at least 20. It closes itself after 7 days with none. The issue holds the page, kind, name and scrubbed message, the count, which builds, browsers, systems and device classes, and the top frames of the newest example. Never the raw blobs.
- **Weekly** (Monday's first run, Manila time): one **error digest** issue, labelled `error-report`, closing last week's: the 20 commonest fingerprints with this week's count against last week's, the build they first appeared in, and one example each. Staging's and previews' are left out.
- About 30 SQL queries a day, against the 10,000 free.

These issues are public: the repository is. Everything in them has been through the scrub twice and carries nothing about a person; it reads like any bug report. The alternative, a studio panel only the owner can open, needs the owner's design and more code. Owner decision 3 below.

## Privacy text

The privacy policy is the owner's document, not in the repo (`docs/operations.md`, Where everything lives; ready-for-100k 06). Ticket 01 hands the owner this paragraph to add, or to rewrite:

> **Error reports.** When something goes wrong in Para (the map fails to load, or a screen stops working), the app sends Para a short, anonymous report so we can fix it: what went wrong, which page, the app's version, the type of browser and system, and a rough description of the device (such as screen sharpness and whether it has a touchscreen). It never includes your location, the routes or places you looked at, anything you typed, or anything that identifies you or your phone. Your IP address is used only to stop too many reports from one place, and is not stored. Reports are kept for three months, by Cloudflare, which hosts Para.

The public map's promise changes too: ADR 0001 says "the public map still sends nothing". Ticket 01 records the new decision as ADR 0016 and amends 0001 and 0004 to point to it.

## Tickets

| #   | Ticket                                                                                                                 | Who    | Blocked by       |
| --- | ---------------------------------------------------------------------------------------------------------------------- | ------ | ---------------- |
| 01  | [The decision's records](issues/01-the-decision-records.md): ADR 0016, the glossary, operations, the privacy paragraph | Sonnet | –                |
| 02  | [The Worker's `/api/errors`](issues/02-worker-api-errors.md)                                                           | Opus   | –                |
| 03  | [The page's reporter](issues/03-the-page-reporter.md)                                                                  | Opus   | 02               |
| 04  | [The map's own failures](issues/04-map-failures.md)                                                                    | Opus   | 03               |
| 05  | [Alarms and the weekly digest](issues/05-alarms-and-digest.md)                                                         | Opus   | 02, owner step 3 |
| 06  | [The contributor app's reports](issues/06-contributor-app.md) (later)                                                  | Opus   | 03               |

02 and 01 can run side by side. 05 changes `.github/` and so merges alone (`docs/agents/how-we-work.md`).

## The owner's steps

1. **Workers Paid** (ready-for-100k 07, first item). Recommended before the public map reports from every visit; without it, the public map reports from a quarter of visits.
2. **Check Analytics Engine is on** for the Para account: Cloudflare → Workers & Pages → Analytics Engine. If it offers to set it up, accept. Nothing else to create: the datasets are made by the first report. If the first deploy with the binding fails on a permission, the deploy token ("Edit Cloudflare Workers") needs one more; ticket 02 says which.
3. **A read-only token for the watch:** Cloudflare → My Profile → API Tokens → Create Custom Token, named "Para error reports (read)": Account → Account Analytics → Read, for the Para account only. Then GitHub → ParaOrg/Para → Settings → Secrets and variables → Actions → New repository secret `CLOUDFLARE_ANALYTICS_TOKEN`. A repository secret, not an environment's: an environment would add a deployment record to the repository every hour, and this token can only read counts. The account id is already a repository secret (`CLOUDFLARE_ACCOUNT_ID`).
4. **The emergency stop, made and left off:** Cloudflare → para-commute.org → Security → WAF → Custom rules → Create: name "Stop error reports", URI Path equals `/api/errors`, action Block, then turn it off. The Free plan allows 5 custom rules.
5. **The privacy policy:** add the paragraph above (or your own words) to your document before ticket 03 ships.
6. **Three decisions,** with the hub's recommendation first:
   1. Turn the public map's reports on only after Workers Paid (recommended), or now at a quarter of visits.
   2. The alarm thresholds: a new error at 20 an hour, a known one at 5 times its usual and 20 (recommended), or other numbers.
   3. Alarms and digests as public GitHub issues, scrubbed (recommended), or a private studio panel later (needs your design).
