# Error reports: hearing about errors on commuters' phones

Written 2026-12-16, from ticket [ready-for-100k 08](../ready-for-100k/issues/08-phone-error-reports.md). The owner chose option **B, our own**: the app sends a short error note to Para's own Worker, which keeps a count and the latest examples. No Sentry, no new company, no new npm package.

Brought up to date on 2026-12-22, when the owner decided that error reports must be **live before launch** ([launch-v1](../launch-v1/spec.md), question 2). Since the plan was first written: the site moved to `para.ph`; the owner subscribed to Workers Paid (2026-12-18); the contributor page and the Android app are being taken off production for launch, their code kept for the commuter app's Record tab; and the launch is the public map and the studio.

## Why

A trackpad pinch on the owner's laptop broke the map for every Windows touchpad user, and nobody said so. Most commuters are on budget Android phones, where a map that fails to draw, a lost WebGL context or a card that throws is seen by the commuter and by no one else. The watch (ready-for-100k 04) sees the site, the tiles and the jobs from outside; it cannot see a phone.

What this will and won't catch: anything that throws, rejects, trips an error boundary, fails the map's style, loses WebGL and doesn't get it back, or leaves the map undrawn when its load clock runs out. A gesture that silently does nothing (the pinch bug's first symptom) throws nothing; only the blank map that followed it would show up, as a lost context or a map that never drew.

## What launches, and in what order

Error reports are a launch need: tickets 01 to 05 and 07 are all done before Coming soon lifts. Ticket 06 is after launch.

| #   | Ticket                                                                                                                | Who    | Status          | Blocked by                                              | Launch |
| --- | --------------------------------------------------------------------------------------------------------------------- | ------ | --------------- | ------------------------------------------------------- | ------ |
| 01  | [The decision's records](issues/01-the-decision-records.md): the ADR, the glossary, operations, the privacy paragraph | Sonnet | built           | none                                                    | Needed |
| 02  | [The Worker's `/api/errors`](issues/02-worker-api-errors.md)                                                          | Opus   | ready-for-agent | none                                                    | Needed |
| 03  | [The page's reporter](issues/03-the-page-reporter.md)                                                                 | Opus   | built           | 02                                                      | Needed |
| 04  | [The map's own failures](issues/04-map-failures.md)                                                                   | Opus   | ready-for-agent | 03                                                      | Needed |
| 05  | [Alarms and the weekly digest](issues/05-alarms-and-digest.md)                                                        | Opus   | built           | 02; owner step 2 (the read token) for the live run only | Needed |
| 06  | [Reports from the commuter app's Record tab](issues/06-contributor-app.md)                                            | Opus   | needs-info      | 03; the Record tab being planned                        | After  |
| 07  | [Errors the code catches itself](issues/07-caught-errors.md): the published map's files, the studio's queries        | Opus   | ready-for-agent | 03                                                      | Needed |

01 and 02 run side by side; 05 can start once 02 is merged, beside 03. 04 and 07 can run side by side once 03 is merged. 05 changes `.github/` and so merges alone (`docs/agents/how-we-work.md`).

**Reaching `main`.** 02 and 05 can reach `main` in any release: the Worker keeps nothing until a page sends, and 05 only reads. 03, 04 and 07 make the pages send, so they reach `main` only once the privacy text that names error reports is agreed, and before the lift (the owner, 2026-12-22). On 2026-12-25 the owner chose to release them switched off instead: production has no channel until `PRODUCTION_CHANNEL` (`src/shared/config/report-channel.ts`) is set, which is done together with the published policy. Until the lift, `para.ph` shows Coming soon, so on production only the studio would send; the public map's reports start with the lift itself.

## The promise

A report never carries the commuter's location, the route or place they looked at, what they typed, or anything that identifies them or their phone. It carries only:

| Field                               | Example                                                                                                                | Where it comes from                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The page                            | `public-map`, `studio`                                                                                                 | The page's own `main.tsx`                                                                     |
| What kind of failure                | `error`, `rejection`, `boundary`, `preload`, `webgl-none`, `map-style`, `webgl-lost`, `map-timeout`, `data`, `query`   | Which listener caught it                                                                      |
| The error                           | `TypeError` (an identifier, nothing else), its message cut to 300 characters, the stack cut to 12 frames and 2,000 characters | The error, scrubbed on the phone (below)                                                      |
| Whether the browser zoom changed (`webgl-lost` and `map-timeout` only) | `zoomed: true`, when the pixel ratio at the failure differs from the one at opening (ticket 04)   | The page's `devicePixelRatio`, compared on the phone; the ratio itself is the device class's bucket |
| The app's version                   | `6075e720bf`                                                                                                           | A new build constant, `__PARA_BUILD__`: git's short id of the `src/` folder ("The version", below) |
| Browser and system family           | `Chrome 131`, `Android 14`                                                                                             | Worked out by the Worker from the request's `User-Agent`, which is then dropped: never stored |
| Device class                        | pixel ratio 1, 1.5, 2 or 3; pointer coarse or fine; memory ≤2, 4 or ≥8 GB where the browser says; installed app or tab | Coarse buckets on the phone                                                                   |
| Graphics family (map failures only) | `Adreno`, `Mali`, `PowerVR`, `Intel`, `AMD`, `NVIDIA`, `Apple`, `SwiftShader`, `other`                                 | MapLibre's WebGL context, reduced to the family name                                          |
| How often in this visit, and when   | 3 times, first 41 s after the page opened                                                                              | The phone's own count                                                                         |

Never sent or kept: the address (beyond the path's page), coordinates, route, direction, place or hotspot ids, search text, the full user-agent string, the IP address (it reaches Cloudflare's rate limiter in memory only, as the route report's does, and is never stored or logged), the country, any account id or email, cookies (the studio's requests carry Cloudflare Access's cookie; the Worker never reads it) or storage contents.

**The scrub, on the phone, before anything is queued** (`src/shared/utils/error-scrub.ts` for the message, `error-stack.ts` for the stack; pure, and run again by the Worker, which never trusts the page). Where it can't tell, it removes more:

- A URL keeps only its origin, and a path with no origin only its first segment (`/data/search/streets/qu.json` becomes `/data`: the rest can hold what was typed). This site's own `/assets/…` files are kept whole, with their line, and lose their query and fragment.
- Numbers become `<n>`: two or more numbers with decimals near each other when any has two or more decimals (a latitude and a longitude), one alone with three or more, seven or more digits spaced or dashed as a phone number is, and any run of five or more digits.
- UUIDs, web tokens (JWTs) and any word of 20 or more characters with a digit in it become `<id>`. Anything shaped like an email, in any alphabet, becomes `<email>`.
- Every quoted string, of any length and in straight, curly, guillemet or CJK quotes, becomes `"…"` (a short quote can still be a place name or a search). An apostrophe inside one doesn't end it; where a quote could end in two places, or never ends, everything from the message's first quote on is removed.
- The number in React's `Minified React error #N` is kept: it is a public code, and it is what tells one React crash from another.
- **The scrub can't know a name written with no quotes.** So "nothing you typed" also depends on the code: an error that may be reported is thrown with fixed words, never with a name, a search or a file's name in it.
- Stack frames keep `file:line:col` for this site's own `/assets/` files and drop every other frame's path. A stack's line that isn't surely a frame is left out: it is the message again, which is sent on its own. A report whose top frame is a browser extension (`chrome-extension:`, `moz-extension:`, `safari-web-extension:`) is dropped whole: not ours.
- `Script error.` with no stack (a cross-origin script the browser hides) and `ResizeObserver loop …` (harmless) are dropped.

**The privacy pages.** The policy and terms are built as `/privacy` and `/terms` by [launch-v1 ticket 02](../launch-v1/issues/02-privacy-and-terms-pages.md), from the owner's document. Because error reports ship before launch, that page must carry the paragraph in "Privacy text" below (or the owner's own words for it), checked against this table. Ticket 01 hands the paragraph over.

## Where it lives: a route on the site's Worker

`POST /api/errors` on the `para` Worker (`wrangler.jsonc`, `workers/site/`), beside `/api/report`. Not a new Worker.

- The script already runs first for every address (`"run_worker_first": true`, which stays after the lift: launch-v1 ticket 01), so the route costs one `if` in `workers/site/src/index.ts` and a new module, `workers/site/src/errors.ts`. Today any other `/api/` address answers 404, so the new route goes before that line and before the route report's secrets check.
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
- `blob1`–`blob17`: channel (`production`, `staging`, `preview`), page, kind, error name, message, stack, build, browser, browser major, OS, OS major, pixel ratio, pointer, memory, graphics family (map failures only, else empty), installed or tab, and zoomed (`yes` or empty, `webgl-lost` and `map-timeout` only, ticket 04).
- `double1`: times it happened in the visit (capped at 50); `double2`: seconds from the page's opening to the first time.

**The fingerprint**, worked out by the Worker only (`workers/site/src/error-fingerprint.ts`): the first 32 hex characters of SHA-256 (the Worker's built-in `crypto.subtle`), of the page, the kind, the name and the message as a JSON array, so no value can move the boundary between two. The message has every number made `0` and every quoted string made `''`, except the number in `Minified React error #N`, which stays, so each React crash has an alarm of its own. Not the stack: minified names and line numbers change with every build, and one bug should stay one fingerprint across releases. The build is in the blobs, so a digest still says which builds it happened on. Not a 32-bit hash: anyone can send a report, and in the review a message made to share a real error's 32-bit fingerprint took 0.1 s to find. A forged report can still copy a real error's own words, which counts it with that error.

## The hosts, since para.ph

The channel is read from the request's host by one function both sides share, `reportChannelOf(hostname)` in `src/shared/config/report-channel.ts` (the Worker imports it from `src/` as it imports the route report's schema):

| Host                                                         | Channel      | Why                                                                                                                                    |
| ------------------------------------------------------------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `para.ph`                                                    | `production` | The site. `www.para.ph` never reaches the Worker: a Redirect Rule sends it to `para.ph` (`docs/operations.md`, Where everything lives) |
| `para.para-ph-info.workers.dev`                              | `production` | The Worker's own address, which serves what `para.ph` does                                                                             |
| `staging-para.para-ph-info.workers.dev`                      | `staging`    | The staging site                                                                                                                       |
| any other `<name>-para.para-ph-info.workers.dev`             | `preview`    | A pull request's Preview: the pattern `PREVIEW_HOST` in `workers/site/src/coming-soon.ts` and `src/shared/config/map-hosts.ts`         |
| `www.para-commute.org`, `para-commute.org`, any other host   | none         | The old address sends every page to `para.ph`, so no page built with the reporter runs there. `localhost` and `127.0.0.1` are off too  |

The Preview pattern has two copies already. #1617 (the contributor page off) adds `isPreviewHost` in `workers/site/src/hosts.ts`: if it has landed when 02 is built, `report-channel.ts` imports `isPreviewHost` from there, and so does anything else that needs it; if not, 02 writes the pattern once in `report-channel.ts` and the later of the two PRs makes one import the other.

## Abuse limits

Checked in this order, cheapest first, like `/api/report`:

1. **Method and route:** only `POST /api/errors`; anything else 405.
2. **Channel by host** (the table above): no channel, 204 and nothing kept.
3. **Type:** `text/plain` (what `sendBeacon` sends for a string) or `application/json`; else 415.
4. **Same site:** a request whose `Sec-Fetch-Site` is present and is not `same-origin` is 403. Browsers set it and pages can't, so another site's page can't post through a commuter's browser. It stops nothing else: curl sends no such header, or any header it likes.
5. **Bots:** a `User-Agent` that names itself a bot, crawler, spider or headless browser, or that is empty: 204 and nothing kept.
6. **Rate limit, per address:** a second Rate Limiting binding, `ERROR_LIMIT`, **60 requests a minute per address**, keyed and forgotten as `REPORT_LIMIT` is. Many Philippine phones share one public address (carrier-grade NAT on Globe, Smart and DITO), so a per-address limit must leave room for a whole neighbourhood behind one; one phone sends at most 3 a visit. Past it, 429; the page never retries.
7. **Rate limit, for everyone:** a third binding, `ERROR_ALL_LIMIT`, keyed by the one constant `all`: 120 requests a minute. Cloudflare's limiter counts per location, so this is 120 a minute at each of the few locations that serve the Philippines. Past it, 429. It bounds what a flood, real or forged, can write.
8. **Size:** a body over 8 KB is 413, checked from `content-length` and again from the bytes read. The page packs its batches to fit (ticket 03), so a real batch never meets it.
9. **Shape:** `errorReportBatchSchema` (`src/shared/lib/error-report-schema.ts`, Zod, shared with the page): 1 to 5 notes, every field its length and one of its allowed values, and `name` an identifier (`^[A-Za-z_$][A-Za-z0-9_$.]{0,59}$`: `TypeError`, `MapTimeout`, `DOMException`); anything else 400.
10. **Write:** each note scrubbed again, fingerprinted, and written. The answer is always 204 with no body.

A missing `ERRORS`, `ERROR_LIMIT` or `ERROR_ALL_LIMIT` binding (a Preview made before the `previews` block named them) answers 204 and keeps nothing.

**Anyone can send a report.** Nothing here proves a request came from Para's page: the endpoint takes anonymous notes by design, and a script on any computer can send well-formed ones, from as many addresses as it has. Two addresses at the per-address limit clear an alarm's threshold within minutes. So the plan limits what a forged report can do rather than trying to refuse it: it can't write outside its fields (the shape), can't put markup, links or mentions in an issue (the alarm rules in "Reading it"), can't open more than 3 alarm issues a run, can't crowd out the watch's own alerts (a label of its own), and can't write more than the global limit allows. The owner can mute a fingerprint for good, and the WAF rule stops the lot.

**The emergency stop** that costs no Worker request: a WAF custom rule on the `para.ph` zone, `URI Path equals /api/errors` → Block, made ahead of time and left off. Turning it on stops every report from `para.ph` within a minute, at Cloudflare's edge, before the Worker runs. The page drops what it can't send and carries on. The zone is on the Free plan, which allows 5 custom rules. The `workers.dev` addresses are not behind the zone and so not covered; they carry next to no visits.

## Cost: inside the owner's $5 Workers Paid plan

Nothing here adds to the bill at launch traffic. From Cloudflare's pricing pages read 2026-12-22, and `docs/operations.md` (Costs and limits):

- **Worker requests.** Workers Paid includes 10 million requests a month across the account, then $0.30 a million, with no daily cap. The site Worker already runs first for every address (`"run_worker_first": true`), so a visit to the map already costs it tens of requests. A visit sends at most 3 reports, and most send none. At 100,000 visits a month, an error on every visit would add 300,000 requests: 3% of the included 10 million.
- **Analytics Engine.** Not billed yet. Once it is: 10 million data points written a month included; that worst case is 1.5 million (3 requests of 5 notes). Read queries: about 5 a run, hourly, about 3,600 a month against 1 million included.
- **The rate limits' cost.** The bindings and the WAF rule cost nothing. What a limit can't stop is a request reaching the Worker: a refused request is still a Worker request, as one to any address of the site already is (`run_worker_first`). What the limits bound is the writing. One address at 60 a minute could write up to 13 million notes a month (2.6 million requests of 5); the global limit holds every sender together to 120 requests a minute a location, up to about 26 million notes a month at one location if it were kept up all month. Analytics Engine isn't billed yet; once it is, that worst case is about $4 a month over the included 10 million ($0.25 a million), and the WAF rule ends it sooner. Real traffic stays far below either: 100,000 visits a month with an error on every one is about 7 requests a minute.
- **GitHub Actions:** free for a public repository; one short job an hour.

So the public map reports from every visit, and there is no sampling on the phone (the plan of 2026-12-16 sampled a quarter of visits on Workers Free). A flood of one error is sampled by Analytics Engine itself, above, and the WAF rule is the stop.

## The page's side

Two halves, each a chunk of its own (the coordinator, 2026-12-22, within the owner's 2 kB cap: the scrub alone is about 1.9 kB gzipped, so the reporter, the scrub and 04's map watching can't share one):

- **`error-reports`** (`src/shared/lib/error-reports.ts`), with the page's first script, under 2 kB gzipped with room left for 04: the listeners, the channel check, and what failed, kept raw in the page's memory, at most 10 different failures.
- **`error-report-sender`** (`src/shared/lib/error-report-sender.ts`, with `error-report-batch.ts` and `error-report-device.ts`), under 4 kB: the scrub, the dedupe, the packing and the sending. Fetched once the page has loaded and is idle, or at once if a failure is waiting.

Nothing raw is sent, stored or logged. If the sender can't be fetched, what waits is dropped and nothing more is heard in that visit: no second try, no console line, and no report of its own failed fetch. **What the split can miss:** a failure on a page closed before the sender came, and every failure of a visit whose sender can't be fetched, with no signal or after a release that took the old chunk away. An installed app, or a phone whose offline worker is in place, has the sender stored with the page's other files.

**The version** is git's short id of the `src/` folder (`git rev-parse --short=10 HEAD:src`, `scripts/node/build-id.ts`), not the commit's. The build constant is part of the page's code, which the offline worker stores by its content: with the commit's id in it, each publish that commits only a new map file would give every phone a new version to reload, for code that hadn't changed. `git log -m --first-parent --format=%h --find-object=<id> <branch> | tail -1` names the commit that brought it to that branch. An upgrade of a package alone keeps the id; the stack's file names still differ.

Each launch page starts it from a one-line module of its own, `src/app/public-map/start-error-reports.ts` (`startErrorReports('public-map')`) and `src/app/studio/start-error-reports.ts` (`'studio'`), which is the **first import** of the page's `main.tsx`. The build puts the page's other modules in chunks that run before the page's own script, so `error-reports` listens as it loads, and that first import makes it the first chunk to run: an error thrown while the rest load is heard, and `startErrorReports` then says which page it was. The contributor page carries the chunk through the error boundary, but never starts it, so nothing is fetched or sent there. (`import-x/order` leaves side-effect imports where they are; ticket 03 checks it.) The contributor page is off in production for launch (the owner, 2026-12-22) and doesn't start it; ticket 06 covers its successor, the commuter app's Record tab.

- **Off** in development (`import.meta.env.DEV`), and wherever `reportChannelOf` gives no channel (`vite preview`, the browser suites, `localhost`, the old address). Nothing is listened to, nothing is sent.
- **Listens to** `window` `error` and `unhandledrejection`, and to `vite:preloadError` (`preload`): a chunk fetched on demand that no longer exists, the common error after a release. It exports `reportError(error, kind)` for the rest:
  - `ErrorBoundary.componentDidCatch` (`src/shared/ui/error-boundary.tsx`): `boundary`. React 19 passes errors no boundary caught to `window`'s `error`, so those come through the listener.
  - The map's own failures (ticket 04): a map that could not be made (`webgl-none`), the style that failed with no fallback (`map-style`), a WebGL context lost and not restored within 10 seconds (`webgl-lost`), and the load clock running out with nothing drawn (`map-timeout`). A tile, glyph or sprite that didn't arrive is not reported: it's the phone's signal, not a bug, and today it only reaches the console (`map-errors.ts`).
  - Errors the code catches itself (ticket 07): a published-map file that answered but failed its schema (`data`), and a studio query or mutation that failed while the phone was online (`query`). Never a request that failed because the phone is offline.
- **Reads the words of an `Error` alone** (a `DOMException` is one). Anything else thrown or rejected, a string or a row of data, is sent as `Error` with the message `not an Error: string` (its type), and an `Error` from another frame counts as none. The browser's own message stands in only where it hands over no error and the message is one it wrote (`TypeError: …`). A name that isn't letters, `_` or `$`, at most 40, is sent as `Error`: narrower than the Worker's shape, since dots and digits can be an id.
- **Dedupes** per visit: the same kind, name and scrubbed message is one note whose count goes up. At most 10 different notes a visit. A note already sent isn't sent again: a visit is one report of it.
- **Sends** with `navigator.sendBeacon` (a string, so `text/plain`, no preflight), falling back to `fetch` with `keepalive`. 5 seconds after the first note is queued, and again when the page is hidden (`visibilitychange` to hidden, and `pagehide`), whichever has notes waiting. At most 3 sends a visit. Nothing is retried, and nothing is kept between visits.
- **Packs** each send under the Worker's 8 KB: notes go into a batch, at most 5, while the batch's JSON stays under 8,000 bytes as UTF-8; the rest wait for the next send. A note too big on its own has its stack cut, then its message, until it fits. Chosen over raising the Worker's cap to 16 KB because the schema's limits count characters, not bytes: a stack in another script can take 3 or 4 bytes a character, so no fixed cap would hold 5 maximum notes for certain, while packing measures the real bytes, costs a few lines, and keeps the cap tight against abuse.
- **Weighs** 1.11 kB gzipped listening (Vite's modulepreload polyfill, moved out of `shared`, is 0.3 kB of it) and 2.76 kB sending, on 2026-12-22 (`scripts/checks/build/error-reports-weight.mjs`); the public page's first load went from 450.66 to 451.52 kB. The listening half arrives with the page's first script, not loaded on demand: a reporter fetched on demand would miss the failed fetch it is there to report. It imports no Zod (the schema is `import type` only) and no user-agent parser (the Worker does that).
- **The weight budget has no room for it.** Staging's build of 2026-12-21 weighed the `shared` chunk at 79.5 of its 80 kB, and MapLibre, React, Zod and the shared code at 419.2 of their 420 kB together (`scripts/checks/build-weight.mjs`): 0.5 kB and 0.8 kB left. Ticket 04 needs room in `shared` too, for the map's watching. Left to `shared`, 03 and 04 fail both checks. So they get a chunk of their own (owner question 1, answered 2026-12-22).

**What this won't catch:** an entry chunk, or a chunk it imports statically, that fails to load. The browser then runs none of the page's modules, the reporter's included, so nothing listens; the page shows the browser's blank screen. The watch's checks of the live site (ready-for-100k 04) are what see a release whose files don't load. Nor a gesture that silently does nothing (above), nor a native crash.

## Reading it: alarms and a weekly digest, as GitHub issues

No new screen. The watch (ready-for-100k 04, `watch.yml`, `scripts/watch/`) already tells the owner about trouble with GitHub issues, and the owner already gets those by email and on the GitHub app. A new hourly workflow, `error-reports.yml`, runs `scripts/watch/errors.mjs`, the entry that ties three pure-or-thin modules together: `error-query.mjs` reads `para_errors` through Analytics Engine's SQL API with a read-only token, `error-alarms.mjs` decides the alarms, and `error-digest.mjs` writes the weekly digest. Their issues are kept by the watch's own `alerts.mjs` and `github.mjs`, which ticket 05 extends (below). Its own workflow rather than a step in `watch.yml`, so the watch's job stays free of the token. A failed run opens an alert through the watch's existing `report-failed-run.mjs` (`FAILED_RUN_WORKFLOWS`), like every other scheduled workflow.

GitHub runs schedules late: the watch, asked for every 15 minutes, has gone 7 hours between runs (#997). So each run reads the **last 3 hours**, not the last one, and an alarm is keyed by fingerprint, so a window that overlaps the run before edits the same issue rather than opening another.

- **Every run:** production only. An **error alarm** is one issue per fingerprint, labelled `error-alarm`, not `alert`: `github.mjs` reads the newest 100 `alert` issues, and error alarms under that label would push the watch's own out of the read. It opens when a fingerprint not seen in the 7 days before has 20 or more reports in the window, or a known one has at least 20 and 5 times its usual 3 hours: those of the median of the 7 days before, not of their average, so a sender has to flood 4 days of 7 to raise it. **At most 3 alarm issues opened a run**, new and reopened together; any more are named, by fingerprint only, in a comment on the third, and wait for the next run. A run writes at most 60 times to GitHub, a second apart: the alarms it opens first, then the digest, then the open alarms' new counts (at most 30), and what closes last. It closes itself after 7 days with none, and the same issue opens again if the error comes back, however long after; a closed alarm labelled `wontfix` is muted for good: never reopened, never opened again.
- **Weekly** (Monday's first run, Manila time): one **error digest** issue, labelled `error-digest`, closing last week's: the 20 commonest fingerprints with this week's count against last week's, the build they first appeared in, and one example each. Staging's and previews' are left out.

**What an issue may hold.** A report is text from anyone (see "Anyone can send a report"), so nothing from it is trusted in an issue:

- The **title** is built only from the page, the kind, the name and the fingerprint (`Error alarm: public-map boundary TypeError (3f9a01c2b4d5)`). The page and kind are from fixed lists. The name is shown only if it is one the code knows (`scripts/watch/error-names.mjs`), else as `Error`: an identifier can still be a sentence. The fingerprint, 32 hex characters of a SHA-256, is shown as its first 12; the whole one is in the issue's hidden marker, and only the whole one is ever matched, for a mute as for an update.
- The **name, the 3 commonest messages** (never the newest, which any one sender could choose) **and the top 5 frames of the commonest stack** go in a code block whose fence is one backtick longer than the longest run of backticks in them (and at least 3), so they can't close it and write markdown below.
- **Every `@`** in them becomes `＠` (U+FF20), so no text mentions a person or a team, inside the fence or out.
- **Links:** none are made; a URL in the text stays inside the fence, where GitHub doesn't turn it into a link, and the scrub has already cut it to its origin.
- The counts, builds, browsers, systems and device classes come from fixed lists or numbers. Never the raw blobs.

**Accepted risks.** Forged reports can still do this much:

- Flood a real error on 4 days of 7 and so raise what is usual for it. That flood is itself an alarm on the first day.
- Keep more than 30 alarms open and frequent. Each run updates the 30 most frequent, so the counts in the others grow old; they still close.
- Send many made-up errors, each more frequent than a real one, and so take the 3 places a run has. The real one waits until they stop. The WAF rule is the answer to a flood.

These issues are public, because the repository is (the owner, 2026-12-21: everything stays open source for now), and GitHub keeps them for good, closed or not: they are not deleted after Analytics Engine's three months. Everything in them has been through the scrub twice and carries nothing about a person; it reads like any bug report. The alternative, a studio panel only the owner can open, needs the owner's design and more code. The owner chose the public issues on 2026-12-22 (question 3).

## Privacy text

The policy is the owner's document, which the owner is sending; launch-v1 ticket 02 checks it against the code and builds `/privacy`. Ticket 01 hands over this paragraph, for the owner to add or rewrite:

> **Error reports.** When something goes wrong in Para (the map fails to load, or a screen stops working), the app sends Para a short, anonymous report so we can fix it: what went wrong, which page, the app's version, the type of browser and system, and a rough description of the device (such as screen sharpness, whether it has a touchscreen, and whether the page was zoomed). It never includes your location, the routes or places you looked at, anything you typed, or anything that identifies you or your phone. Your IP address is used only to stop too many reports from one place; Para doesn't store it. Reports are kept for three months by Cloudflare, which hosts Para. When an error happens often, its report, with anything that could identify a person already removed, becomes a public issue in Para's open-source repository on GitHub, where it stays for good.

The public map's promise changes too: ADR 0001 says "the public map still sends nothing". Ticket 01 records the new decision as an ADR of its own and amends 0001 and 0004 to point to it.

## The owner's steps

Workers Paid, the first step of the plan as written on 2026-12-16, is done (2026-12-18). What remains, all before launch:

1. **Check Analytics Engine is on** for the Para account: Cloudflare → Workers & Pages → Analytics Engine. If it offers to set it up, accept. Nothing else to create: the datasets are made by the first report. If the first deploy with the binding fails on a permission, the deploy token ("Edit Cloudflare Workers") needs one more; ticket 02 says which. Before ticket 02's Preview is checked.
2. **A read-only token for the alarms:** Cloudflare → My Profile → API Tokens → Create Custom Token, named "Para error reports (read)": Account → Account Analytics → Read, for the Para account only. Then GitHub → ParaOrg/Para → Settings → Secrets and variables → Actions → New repository secret `CLOUDFLARE_ANALYTICS_TOKEN`. A repository secret, not an environment's: an environment would add a deployment record to the repository every hour, and this token can only read counts. The account id is already a repository secret (`CLOUDFLARE_ACCOUNT_ID`). For ticket 05's live run.
3. **The emergency stop, made and left off:** Cloudflare → `para.ph` → Security → WAF → Custom rules → Create: name "Stop error reports", URI Path equals `/api/errors`, action Block, then turn it off.
4. **The privacy text:** add the paragraph above (or your own words) to your document, so `/privacy` carries it (launch-v1 02).
5. **Three answers,** below: given on 2026-12-22.

## Owner questions, answered

The owner answered all three on 2026-12-22, each as recommended: **1, A**, a chunk of its own under a 2 kB cap, with 04's bytes counted in it; **2, yes**, released before Coming soon lifts; **3, public GitHub issues**, scrubbed. [ADR 0020](../../docs/adr/0020-pages-send-anonymous-error-reports.md) records them. The questions as they were asked:

1. **The weight budget** (blocks ticket 03, and so 04). The reporter, about 1 kB gzipped, and 04's map watching, a few hundred bytes more, don't fit the 0.5 kB left in the `shared` chunk or the 0.8 kB left in the 420 kB budget. Either:
   - **A. A chunk of its own** (recommended): `error-reports`, kept out of `shared` by `vite.config.ts`'s exclusions, loaded with the page's first script (the first import of each page's `main.tsx`) and capped at 2 kB gzipped by a build check of its own, as `route-cards` has its own 4 kB. It holds the reporter, the scrub, the channel, the graphics family and the map's failure watching (a function that takes the map's events, with no MapLibre import), so the map view adds one call to `shared`. The phone's first download grows by about 1.5 kB, outside the 420 kB budget, which keeps meaning "MapLibre, React and what the map needs".
   - **B. Raise the budgets** by 1.5 kB: `shared` to 81.5 and the total to 421.5.
   - **C. Win the bytes back first,** in the tidy the 420 raise asked for, and build 03 and 04 after it.
2. **May the reporter reach `main` before the lift?** Recommended: yes, once the paragraph is in your policy document and launch-v1 02's `/privacy` page is built with it. Until the lift only the studio sends from production, which proves the dataset, the limits and the alarms on real traffic before commuters arrive; the public map's reports start with the lift. The alternative is to hold 03, 04 and 07 on `staging` and release them with the lift, so the first production report is a commuter's.
3. **Alarms and digests as public GitHub issues**, scrubbed, kept for good, and written only as "What an issue may hold" allows (recommended, in keeping with "all open source for now"), or a private studio panel later (needs your design). Their thresholds: a new error at 20 reports in 3 hours, a known one at 5 times its usual and at least 20 (recommended), or other numbers.
