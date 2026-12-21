# Error reports: hearing about errors on commuters' phones

Written 2026-12-16, from ticket [ready-for-100k 08](../ready-for-100k/issues/08-phone-error-reports.md). The owner chose option **B, our own**: the app sends a short error note to Para's own Worker, which keeps a count and the latest examples. No Sentry, no new company, no new npm package.

Brought up to date on 2026-12-22, when the owner decided that error reports must be **live before launch** ([launch-v1](../launch-v1/spec.md), question 2). Since the plan was first written: the site moved to `para.ph`; the owner subscribed to Workers Paid (2026-12-18); the contributor page and the Android app are being taken off production for launch, their code kept for the commuter app's Record tab; and the launch is the public map and the studio.

## Why

A trackpad pinch on the owner's laptop broke the map for every Windows touchpad user, and nobody said so. Most commuters are on budget Android phones, where a map that fails to draw, a lost WebGL context or a card that throws is seen by the commuter and by no one else. The watch (ready-for-100k 04) sees the site, the tiles and the jobs from outside; it cannot see a phone.

What this will and won't catch: anything that throws, rejects, trips an error boundary, fails the map's style, loses WebGL and doesn't get it back, or leaves the map undrawn when its load clock runs out. A gesture that silently does nothing (the pinch bug's first symptom) throws nothing; only the blank map that followed it would show up, as a lost context or a map that never drew.

## What launches, and in what order

Error reports are a launch need: tickets 01 to 05 are all done before Coming soon lifts. Ticket 06 is after launch.

| #   | Ticket                                                                                                                | Who    | Status          | Blocked by                                              | Launch |
| --- | --------------------------------------------------------------------------------------------------------------------- | ------ | --------------- | ------------------------------------------------------- | ------ |
| 01  | [The decision's records](issues/01-the-decision-records.md): the ADR, the glossary, operations, the privacy paragraph | Sonnet | ready-for-agent | none                                                    | Needed |
| 02  | [The Worker's `/api/errors`](issues/02-worker-api-errors.md)                                                          | Opus   | ready-for-agent | none                                                    | Needed |
| 03  | [The page's reporter](issues/03-the-page-reporter.md)                                                                 | Opus   | needs-info      | 02; owner question 1 (the weight budget)                | Needed |
| 04  | [The map's own failures](issues/04-map-failures.md)                                                                   | Opus   | ready-for-agent | 03                                                      | Needed |
| 05  | [Alarms and the weekly digest](issues/05-alarms-and-digest.md)                                                        | Opus   | ready-for-agent | 02; owner step 2 (the read token) for the live run only | Needed |
| 06  | [Reports from the commuter app's Record tab](issues/06-contributor-app.md)                                            | Opus   | needs-info      | 03; the Record tab being planned                        | After  |

01 and 02 run side by side; 05 can start once 02 is merged, beside 03. 05 changes `.github/` and so merges alone (`docs/agents/how-we-work.md`).

**Reaching `main`.** 02 and 05 can reach `main` in any release: the Worker keeps nothing until a page sends, and 05 only reads. 03 and 04 make the pages send, so they reach `main` only once the privacy text that names error reports is agreed (owner question 2). Until the lift, `para.ph` shows Coming soon, so on production only the studio would send; the public map's reports start with the lift itself.

## The promise

A report never carries the commuter's location, the route or place they looked at, what they typed, or anything that identifies them or their phone. It carries only:

| Field                               | Example                                                                                                                | Where it comes from                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The page                            | `public-map`, `studio`                                                                                                 | The page's own `main.tsx`                                                                     |
| What kind of failure                | `error`, `rejection`, `boundary`, `webgl-none`, `map-style`, `webgl-lost`, `map-timeout`                               | Which listener caught it                                                                      |
| The error                           | `TypeError`, its message cut to 300 characters, the stack cut to 12 frames and 2,000 characters                        | The error, scrubbed on the phone (below)                                                      |
| The app's version                   | `a1b2c3d`                                                                                                              | A new build constant, `__PARA_BUILD__`, the commit's short id                                 |
| Browser and system family           | `Chrome 131`, `Android 14`                                                                                             | Worked out by the Worker from the request's `User-Agent`, which is then dropped: never stored |
| Device class                        | pixel ratio 1, 1.5, 2 or 3; pointer coarse or fine; memory ≤2, 4 or ≥8 GB where the browser says; installed app or tab | Coarse buckets on the phone                                                                   |
| Graphics family (map failures only) | `Adreno`, `Mali`, `PowerVR`, `Intel`, `AMD`, `NVIDIA`, `Apple`, `SwiftShader`, `other`                                 | MapLibre's WebGL context, reduced to the family name                                          |
| How often in this visit, and when   | 3 times, first 41 s after the page opened                                                                              | The phone's own count                                                                         |

Never sent or kept: the address (beyond the path's page), coordinates, route, direction, place or hotspot ids, search text, the full user-agent string, the IP address (it reaches Cloudflare's rate limiter in memory only, as the route report's does, and is never stored or logged), the country, any account id or email, cookies (the studio's requests carry Cloudflare Access's cookie; the Worker never reads it) or storage contents.

**The scrub, on the phone, before anything is queued** (`src/shared/utils/error-scrub.ts`, pure, and run again by the Worker, which never trusts the page):

- Every URL loses its query and fragment; a URL that is not this site's own `/assets/…` keeps only its origin.
- UUIDs become `<id>`; numbers with four or more decimals (a coordinate's shape) become `<n>`; runs of five or more digits become `<n>`; anything shaped like an email becomes `<email>`; text in quotes longer than 40 characters becomes `"…"`.
- Stack frames keep `file:line:col` for this site's own `/assets/` files and drop every other frame's path. A report whose top frame is a browser extension (`chrome-extension:`, `moz-extension:`, `safari-web-extension:`) is dropped whole: not ours.
- `Script error.` with no stack (a cross-origin script the browser hides) and `ResizeObserver loop …` (harmless) are dropped.

**The privacy pages.** The policy and terms are built as `/privacy` and `/terms` by [launch-v1 ticket 02](../launch-v1/issues/02-privacy-and-terms-pages.md), from the owner's document. Because error reports ship before launch, that page must carry the paragraph in "Privacy text" below (or the owner's own words for it), checked against this table. Ticket 01 hands the paragraph over.

## Where it lives: a route on the site's Worker

`POST /api/errors` on the `para` Worker (`wrangler.jsonc`, `workers/site/`), beside `/api/report`. Not a new Worker.

- `/api/*` already runs the script first (`run_worker_first`, which stays after the lift: launch-v1 ticket 01), so the route costs one `if` in `workers/site/src/index.ts` and a new module, `workers/site/src/errors.ts`. Today any other `/api/` address answers 404, so the new route goes before that line and before the route report's secrets check.
- Same origin as every page: no CORS, no new address, and every page's content policy already allows it (`connect-src 'self'`, `public/_headers`).
- Cloudflare Access guards `para.ph/studio` only, so `/api/errors` needs no Access change, and the old address's rule (`old-address.ts`) never redirects `/api/`.
- `deploy.yml` already deploys it, with a Preview for `staging` and every pull request. No new workflow, token or secret to write to it.
- A new Worker would need its own subdomain, CORS, a change to three content policies, a deploy workflow and its own token, for no gain: a request costs the same on either.
- The handler is its own module and its own unit checks. `/api/report` keeps its code, its limiter and its answers unchanged.
- If the site ever moves to Vercel (ADR 0011, paused), `/api/errors` moves beside `/api/report`, and the storage below needs a token there instead of a binding. Noted, not planned for.

## Storage: Workers Analytics Engine

One dataset, `para_errors`, written by an `analytics_engine_datasets` binding, `ERRORS`. Previews (staging and branches) write to a second dataset, `para_errors_preview`, so production's counts hold only production.

A Preview inherits no binding from the top of `wrangler.jsonc` (Cloudflare's Previews documentation, "Configuration", read 2026-12-22: "Previews do not inherit production settings"; storage bindings, Analytics Engine among them, need "the same binding name, pointed at a Preview-safe resource"). So the `previews` block, empty today, gains `ERRORS` → `para_errors_preview` and its own `ERROR_LIMIT`. The signboards' bucket stays out of it, as now: a dataset only Previews write is the test resource the documentation asks for.

| Option                        | Para uses it today  | Fit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Analytics Engine** (chosen) | No                  | Built for counting events. One `writeDataPoint` per note, not awaited, so the answer is not slowed. Counts by fingerprint are a `GROUP BY`; the latest examples are `ORDER BY timestamp DESC LIMIT 5`. Kept 3 months, then gone, with no clean-up job. Samples on its own under a flood, and still counts correctly (`SUM(_sample_interval)`). The dataset is made by the first write: nothing to create. On Workers Paid: 10 million data points written and 1 million read queries a month included, then $0.25 and $1.00 a million; Cloudflare doesn't bill for it yet (pricing page, read 2026-12-22). |
| D1                            | No                  | Exact counts and SQL, but a schema and migrations to keep, three row writes a note (group, day, example), a clean-up cron for retention, and a read endpoint behind a secret of our own. More code for the same answer.                                                                                                                                                                                                                                                                                                                                                                                           |
| KV                            | No                  | No safe way to count (last write wins).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| R2                            | Yes (tiles, backup) | An object store: counting would mean read-modify-write on a file per error, racing across phones.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Supabase                      | Yes                 | The public map must not talk to the database (ADR 0001), and the Worker's route there carries the route report's secret. Wrong place for anonymous noise.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

**The data point** (`workers/site/src/error-point.ts`):

- `index1`: the fingerprint (the sampling key, so a flood of one error is sampled and a rare error never is).
- `blob1`–`blob16`: channel (`production`, `staging`, `preview`), page, kind, error name, message, stack, build, browser, browser major, OS, OS major, pixel ratio, pointer, memory, graphics family, installed or tab.
- `double1`: times it happened in the visit (capped at 50); `double2`: seconds from the page's opening to the first time.

**The fingerprint**, worked out by the Worker only (`workers/site/src/error-fingerprint.ts`): FNV-1a, 32 bits, as 8 hex characters, of `page | kind | name | message`, the message with every digit made `0` and every quoted string made `''`. Not the stack: minified names and line numbers change with every build, and one bug should stay one fingerprint across releases. The build is in the blobs, so a digest still says which builds it happened on.

## The hosts, since para.ph

The channel is read from the request's host by one function both sides share, `reportChannelOf(hostname)` in `src/shared/config/report-channel.ts` (the Worker imports it from `src/` as it imports the route report's schema):

| Host                                                         | Channel      | Why                                                                                                                                    |
| ------------------------------------------------------------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `para.ph`                                                    | `production` | The site. `www.para.ph` never reaches the Worker: a Redirect Rule sends it to `para.ph` (`docs/operations.md`, Where everything lives) |
| `para.para-ph-info.workers.dev`                              | `production` | The Worker's own address, which serves what `para.ph` does                                                                             |
| `staging-para.para-ph-info.workers.dev`                      | `staging`    | The staging site                                                                                                                       |
| any other `<name>-para.para-ph-info.workers.dev`             | `preview`    | A pull request's Preview: the pattern `PREVIEW_HOST` in `workers/site/src/coming-soon.ts` and `src/shared/config/map-hosts.ts`         |
| `www.para-commute.org`, `para-commute.org`, any other host   | none         | The old address sends every page to `para.ph`, so no page built with the reporter runs there. `localhost` and `127.0.0.1` are off too  |

The Preview pattern has two copies already. Ticket 02 writes it once more in `report-channel.ts` only if the lift (launch-v1 01) hasn't by then moved the host rules into a module of their own; if it has, `report-channel.ts` imports from that.

## Abuse limits

Checked in this order, cheapest first, like `/api/report`:

1. **Method and route:** only `POST /api/errors`; anything else 405.
2. **Channel by host** (the table above): no channel, 204 and nothing kept.
3. **Type:** `text/plain` (what `sendBeacon` sends for a string) or `application/json`; else 415.
4. **Same site:** a request whose `Sec-Fetch-Site` is present and is not `same-origin` is 403. Browsers set it and pages can't; a script elsewhere can't post as a commuter's phone.
5. **Bots:** a `User-Agent` that names itself a bot, crawler, spider or headless browser, or that is empty: 204 and nothing kept.
6. **Rate limit:** a second Rate Limiting binding, `ERROR_LIMIT`, 10 requests a minute per sender, keyed and forgotten as `REPORT_LIMIT` is. Past it, 429; the page never retries.
7. **Size:** a body over 8 KB is 413, checked from `content-length` and again from the bytes read.
8. **Shape:** `errorReportBatchSchema` (`src/shared/lib/error-report-schema.ts`, Zod, shared with the page): 1 to 5 notes, every field its length and one of its allowed values; anything else 400.
9. **Write:** each note scrubbed again, fingerprinted, and written. The answer is always 204 with no body.

A missing `ERRORS` or `ERROR_LIMIT` binding (a Preview made before the `previews` block named them) answers 204 and keeps nothing.

**The emergency stop** that costs no Worker request: a WAF custom rule on the `para.ph` zone, `URI Path equals /api/errors` → Block, made ahead of time and left off. Turning it on stops every report from `para.ph` within a minute, at Cloudflare's edge, before the Worker runs. The page drops what it can't send and carries on. The zone is on the Free plan, which allows 5 custom rules. The `workers.dev` addresses are not behind the zone and so not covered; they carry next to no visits.

## Cost: inside the owner's $5 Workers Paid plan

Nothing here adds to the bill at launch traffic. From Cloudflare's pricing pages read 2026-12-22, and `docs/operations.md` (Costs and limits):

- **Worker requests.** Workers Paid includes 10 million requests a month across the account, then $0.30 a million, with no daily cap. The site Worker already runs first for every file (`run_worker_first`), so a visit to the map already costs it tens of requests. A visit sends at most 3 reports, and most send none. At 100,000 visits a month, an error on every visit would add 300,000 requests: 3% of the included 10 million.
- **Analytics Engine.** Not billed yet. Once it is: 10 million data points written a month included; that worst case is 1.5 million (3 requests of 5 notes). Read queries: about 5 a run, hourly, about 3,600 a month against 1 million included.
- **The Rate Limiting binding and the WAF rule:** no charge on these plans.
- **GitHub Actions:** free for a public repository; one short job an hour.

So the public map reports from every visit, and there is no sampling on the phone (the plan of 2026-12-16 sampled a quarter of visits on Workers Free). A flood of one error is sampled by Analytics Engine itself, above, and the WAF rule is the stop.

## The page's side

One small module, `src/shared/lib/error-reports.ts`, started by each launch page's `main.tsx` with its page name: `startErrorReports('public-map')` and `startErrorReports('studio')`. The contributor page is off in production for launch (the owner, 2026-12-22) and doesn't start it; ticket 06 covers its successor, the commuter app's Record tab.

- **Off** in development (`import.meta.env.DEV`), and wherever `reportChannelOf` gives no channel (`vite preview`, the browser suites, `localhost`, the old address). Nothing is listened to, nothing is sent.
- **Listens to** `window` `error` and `unhandledrejection`; and exports `reportError(error, kind)` for the rest:
  - `ErrorBoundary.componentDidCatch` (`src/shared/ui/error-boundary.tsx`): `boundary`. React 19 passes errors no boundary caught to `window`'s `error`, so those come through the listener.
  - The map's own failures (ticket 04): a map that could not be made (`webgl-none`), the style that failed with no fallback (`map-style`), a WebGL context lost and not restored within 10 seconds (`webgl-lost`), and the load clock running out with nothing drawn (`map-timeout`). A tile, glyph or sprite that didn't arrive is not reported: it's the phone's signal, not a bug, and today it only reaches the console (`map-errors.ts`).
- **Dedupes** per visit: the same kind, name and scrubbed message is one note whose count goes up. At most 10 different notes a visit.
- **Sends** with `navigator.sendBeacon` (a string, so `text/plain`, no preflight), falling back to `fetch` with `keepalive`. 5 seconds after the first note is queued, and again when the page is hidden (`visibilitychange` to hidden, and `pagehide`), whichever has notes waiting. At most 3 sends a visit, 5 notes each. Nothing is retried, and nothing is kept between visits.
- **Weighs** about 1 kB gzipped, and arrives with the page's first script, not loaded on demand. A common error after a release is a chunk that can no longer be fetched; a reporter that had to be fetched on demand would miss exactly that. It imports no Zod (the schema is `import type` only) and no user-agent parser (the Worker does that).
- **The weight budget has no room for it.** Staging's build of 2026-12-21 weighed the `shared` chunk at 79.5 of its 80 kB, and MapLibre, React, Zod and the shared code at 419.3 of their 420 kB together (`scripts/checks/build-weight.mjs`). Left to `shared`, the reporter fails both checks. Owner question 1; ticket 03 waits on it.

## Reading it: alarms and a weekly digest, as GitHub issues

No new screen. The watch (ready-for-100k 04, `watch.yml`, `scripts/watch/`) already tells the owner about trouble with GitHub issues, and the owner already gets those by email and on the GitHub app. A new hourly workflow, `error-reports.yml`, runs `scripts/watch/errors.mjs`, which reads `para_errors` through Analytics Engine's SQL API with a read-only token and keeps its issues with the watch's own `alerts.mjs` and `github.mjs`. Its own workflow rather than a step in `watch.yml`, so the watch's job stays free of the token. A failed run opens an alert through the watch's existing `report-failed-run.mjs` (`FAILED_RUN_WORKFLOWS`), like every other scheduled workflow.

GitHub runs schedules late: the watch, asked for every 15 minutes, has gone 7 hours between runs (#997). So each run reads the **last 3 hours**, not the last one, and an alarm is keyed by fingerprint, so a window that overlaps the run before edits the same issue rather than opening another.

- **Every run:** production only. An **error alarm** is one issue per fingerprint, labelled `alert` and `error-report`, kept by `alerts.mjs`'s rules (one issue a problem, edited not duplicated, reopened within a day). It opens when a fingerprint not seen in the 7 days before has 20 or more reports in the window, or a known one has 5 times its 3-hour average over the last 7 days and at least 20. It closes itself after 7 days with none. The issue holds the page, kind, name and scrubbed message, the count, which builds, browsers, systems and device classes, and the top frames of the newest example. Never the raw blobs.
- **Weekly** (Monday's first run, Manila time): one **error digest** issue, labelled `error-report`, closing last week's: the 20 commonest fingerprints with this week's count against last week's, the build they first appeared in, and one example each. Staging's and previews' are left out.

These issues are public: the repository is (the owner, 2026-12-21: everything stays open source for now). Everything in them has been through the scrub twice and carries nothing about a person; it reads like any bug report. The alternative, a studio panel only the owner can open, needs the owner's design and more code. Owner question 3.

## Privacy text

The policy is the owner's document, which the owner is sending; launch-v1 ticket 02 checks it against the code and builds `/privacy`. Ticket 01 hands over this paragraph, for the owner to add or rewrite:

> **Error reports.** When something goes wrong in Para (the map fails to load, or a screen stops working), the app sends Para a short, anonymous report so we can fix it: what went wrong, which page, the app's version, the type of browser and system, and a rough description of the device (such as screen sharpness and whether it has a touchscreen). It never includes your location, the routes or places you looked at, anything you typed, or anything that identifies you or your phone. Your IP address is used only to stop too many reports from one place, and is not stored. Reports are kept for three months, by Cloudflare, which hosts Para.

The public map's promise changes too: ADR 0001 says "the public map still sends nothing". Ticket 01 records the new decision as an ADR of its own and amends 0001 and 0004 to point to it.

## The owner's steps

Workers Paid, the first step of the plan as written on 2026-12-16, is done (2026-12-18). What remains, all before launch:

1. **Check Analytics Engine is on** for the Para account: Cloudflare → Workers & Pages → Analytics Engine. If it offers to set it up, accept. Nothing else to create: the datasets are made by the first report. If the first deploy with the binding fails on a permission, the deploy token ("Edit Cloudflare Workers") needs one more; ticket 02 says which. Before ticket 02's Preview is checked.
2. **A read-only token for the alarms:** Cloudflare → My Profile → API Tokens → Create Custom Token, named "Para error reports (read)": Account → Account Analytics → Read, for the Para account only. Then GitHub → ParaOrg/Para → Settings → Secrets and variables → Actions → New repository secret `CLOUDFLARE_ANALYTICS_TOKEN`. A repository secret, not an environment's: an environment would add a deployment record to the repository every hour, and this token can only read counts. The account id is already a repository secret (`CLOUDFLARE_ACCOUNT_ID`). For ticket 05's live run.
3. **The emergency stop, made and left off:** Cloudflare → `para.ph` → Security → WAF → Custom rules → Create: name "Stop error reports", URI Path equals `/api/errors`, action Block, then turn it off.
4. **The privacy text:** add the paragraph above (or your own words) to your document, so `/privacy` carries it (launch-v1 02).
5. **Three answers,** below.

## Owner questions

1. **The weight budget** (blocks ticket 03). The reporter, about 1 kB gzipped, doesn't fit the 0.5 kB left in the `shared` chunk or the 0.7 kB left in the 420 kB budget. Either:
   - **A. A chunk of its own** (recommended): `error-reports`, kept out of `shared` by `vite.config.ts`'s exclusions and statically imported by each page, so it arrives with the first script, with its own 2 kB cap in a build check, as `route-cards` has its own 4 kB. The phone's first download grows by about 1 kB, outside the 420 kB budget, which keeps meaning "MapLibre, React and what the map needs".
   - **B. Raise the budgets** by 1 kB: `shared` to 81 and the total to 421.
   - **C. Win the bytes back first,** in the tidy the 420 raise asked for, and build 03 after it.
2. **May the reporter reach `main` before the lift?** Recommended: yes, once the paragraph is in your policy document and launch-v1 02's `/privacy` page is built with it. Until the lift only the studio sends from production, which proves the dataset, the limits and the alarms on real traffic before commuters arrive; the public map's reports start with the lift. The alternative is to hold 03 and 04 on `staging` and release them with the lift, so the first production report is a commuter's.
3. **Alarms and digests as public GitHub issues**, scrubbed (recommended, in keeping with "all open source for now"), or a private studio panel later (needs your design). Their thresholds: a new error at 20 reports in 3 hours, a known one at 5 times its usual and at least 20 (recommended), or other numbers.
