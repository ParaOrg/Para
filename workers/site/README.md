# para (the site's Worker)

The Worker that serves the site, `para` (`wrangler.jsonc` at the repo root). Every address runs this script
first (`"run_worker_first": true`) and is served from `dist/` as before, but for what follows. It answers three
addresses, `/api/report`, a commuter's route report, `/api/errors`, the pages' anonymous error reports, and
`/api/counts`, the apps' and the public map's anonymous usage counts, redirects `/app` and everything under it to the map
(302): the download page that was there is gone, and old links and the posters' QR codes still land
somewhere. It serves the published signboards (below). On the production site it shows Coming soon
and on the old address it sends pages to `para.ph` (below). Its record and ADR are in open draft
PR #909, not yet merged; ADR 0010 is now another decision, so #909's ADR takes the next free number, 0012,
when it resumes.

## Coming soon, on the production site

Para is not out yet. On every host but a Preview's (`<name>-para.para-ph-info.workers.dev`, staging's among
them) and a local server's, so on `para.ph`, `www.para.ph`, `www.para-commute.org`, `para-commute.org`,
`para.para-ph-info.workers.dev` and any other name that reaches the Worker, a trailing dot included
(`src/coming-soon.ts`):

- **Every page** (an HTML answer) is answered with `public/coming-soon/index.html` at its own address, 200,
  with `X-Robots-Tag: noindex`, but for `/contribute/` and `/coming-soon/` themselves, and `/studio/` on
  `www.para-commute.org` and `para.ph` alone, behind Access (below). An address with no file, which the
  map's page answers, is Coming soon too, under any folder.
- **The editor** (`/studio/`) is served on `www.para-commute.org` and `para.ph` alone (`STUDIO_HOSTS`),
  where a Cloudflare Access login guards `/studio` (the dashboard: Zero Trust → Access → Applications, one
  destination for each host). On the Worker's own `para.para-ph-info.workers.dev`, `www.para.ph` and any
  other Coming soon host the Worker shows Coming soon itself, so the editor stays shut there even if
  Access's switch for that address is off or changed. A host joins `STUDIO_HOSTS` only once Access guards
  its `/studio`. The bare `para-commute.org` never reaches the Worker: a zone rule redirects it. Its scripts
  under `/assets/` stay readable by their hashed names, which the code in this public repository gives away
  anyway (`.scratch/studio-private/README.md`).
- **`/sw.js`** is the retiring worker (`src/retiring-worker.ts`): a phone that installed the map finds it at
  its next update check, and it deletes the map's stores, removes itself and reloads the map's open tabs
  onto Coming soon. The contributor page's worker and stores, and the editor's open tabs, are left alone.
- **`/whats-new.json`**, the release notes, which describe the map, is not found (404, `no-store`). Only the
  map's page reads it, and the retiring worker deletes the store an installed map kept it in.
- **Files** (scripts, styles, pictures, `/data/`, `/robots.txt`) and `/api/*` are served as on any host, with
  one read of `dist/` each. Every address is a Worker request, the files' too (`docs/operations.md`,
  Costs and limits).
- **The studio's Public map panel** frames `/?studio-public=1`, so on production it shows Coming soon:
  Coming soon may be framed by its own site, never by another. Check the published map in that panel on
  staging while Coming soon is on.
- **Crawlers** may read every page (`public/robots.txt` disallows nothing): they have to fetch a page to
  see its `noindex`, and the map's old listings leave the search engines only once they have. Add
  `Disallow: /` once they are gone.

Every Preview, staging's among them, keeps the map. To put the map on show, take `servePage` out of
`src/index.ts`, and `run_worker_first` back to the paths the script needs.

## The contributor page, unlisted on the production site

`/contribute/` and its offline worker, `/contribute/sw.js`, are served as built on `para.ph` as on any host.
Nothing on the public map links to the page: its HTML says `noindex`, and the public map draws no App tabs
(`src/app/public-map/app-tabs-hosts.ts`). It stays until Record and Account are inside the commuter app
(`docs/adr/0019`), so rides a phone has not sent can still be sent, and a contributor can manage their
account.

## The old address, www.para-commute.org

Para is at `para.ph`. On `www.para-commute.org`, and on the bare `para-commute.org` should it reach the
Worker (a zone rule redirects it today), in any case and with a trailing dot (`src/old-address.ts`):

- **Every page** (a GET or HEAD) answers a **302** to `https://para.ph` with the same path and query, `/`,
  `/contribute/` and `/studio/` among them, with `Cache-Control: no-store`. The studio's lands on
  `para.ph/studio/`, where Access asks for the login and the editor is served (`STUDIO_HOSTS`, above).
  `/app` and everything under it, the download page that is gone, go straight to `https://para.ph/` in one
  hop.
- **A page is told from a file by its address**: a file's ends in an extension other than `.html`
  (`/assets/index-abc.js`, `/data/index.v6.json`, `/robots.txt`), and anything under `/data/` or `/api/`
  is a file too. Request headers (`Sec-Fetch-Mode: navigate`, `Accept: text/html`) are not used: older
  browsers, curl and the watch don't send them, and an address answers every client the same. So no
  script, style or picture an old page still open asks for is ever sent to `para.ph`, where the browser
  would refuse it.
- **Files and `/data/`** are served as before, with no redirect. Android apps already installed read
  `www.para-commute.org/data/index.v6.json` for as long as the domain is kept.
- **`/sw.js`** stays the map's retiring worker (above).
- **`/contribute/sw.js`** is the contributor page's retiring worker (`src/retiring-contribute-worker.ts`).
  It does not skip waiting on install: it waits for the page's `SKIP_WAITING`, which the page sends only
  when no recording is open (`src/app/contribute/register-worker.ts`), or for every tab to close. Then it
  deletes the page's stores (`para-contribute-*` and `parapo-contribute-*`, the prefixes in
  `src/app/contribute/contribute-sw.ts`), claims its tabs, and removes itself. It has no fetch handler. The
  page reloads on the takeover when no recording is open, and the reload is redirected to `para.ph`.
- **A recording cut short by a killed tab is not covered.** The wait protects only a tab that stays open.
  If the phone discards the tab or the browser is killed mid-recording, nothing sends `SKIP_WAITING`: the
  worker activates once no tab is left, and the reopened page is redirected to `para.ph`. That ride stays
  unsent in the old address's IndexedDB. The owner accepted the loss of unsent browser rides at the old
  address (D4 in `.scratch/para-ph-domain/README.md`). The worker clears Cache Storage alone, never
  IndexedDB, so the ride is still there should it ever need rescuing.
- **Any other method** (a POST) is not redirected, since a 302 would turn it into a GET.

`para.ph`, `www.para.ph`, `para.para-ph-info.workers.dev` and every Preview are untouched. To undo it, revert
the pull request that added `src/old-address.ts`: the 302s were never stored, so the old address serves
everything again at once.

## The limit on /data/

One address may ask for 300 files a minute under `/data/`, the published map: the index, the lines, the signboards, the areas, the landmarks and the rest (`DATA_LIMIT` in `wrangler.jsonc`, `workers/tiles/src/rate-limit.ts`, which the tiles Worker shares). Past it the answer is a **429** with `Retry-After: 60`, `Cache-Control: no-store` and one line of text, before any file or the signboards' bucket is read.

- **What it is for:** keeping one caller from loading the site's files and the bucket hard enough to slow Para or add to its bill. It doesn't keep the data from being copied: the map is public under the ODbL, and at 300 a minute the whole of it can be read in minutes. A refused request is still a Worker request, and is billed as one; only a WAF rule on the zone stops a request before the Worker.
- **Pages, scripts and `/api/` are not counted.**
- **Who is one caller:** an IPv4 address, or the first half (the /64) of an IPv6 one, which is what one phone or server holds. It is handed to Cloudflare's limiter, in memory, and never stored or logged (Q196).
- **It is approximate.** Cloudflare counts at each of its locations apart, and a little late, so a burst may pass the number before it is refused.
- **If the binding is missing or the limiter fails, everything is served.**
- **Staging and every Preview** have the same number in a namespace of their own (`1021`), so a 429 can be seen there before a release. What they read from production still counts there: the tiles, and a signboard a Preview hasn't got.

**Why 300.** Measured on 2027-01-01 with a build of the public map on an emulated phone, counting what reached the server:

| What a phone does | Requests under `/data/` |
| --- | --- |
| Opens the map for the first time | 3 |
| Opens it again | 2 |
| Six taps on routes and hotspots in 13 seconds | 12 |
| Zooms to the street and pans for 42 seconds | 13 |
| Opens the biggest hub there is (21 directions, 4 signboards; counted from the index) | 25 |
| Opens the hub with the most signboards (14 directions, 19 signboards; counted from the index) | 33 |

Philippine mobile networks put many phones behind one address, so the number is for a crowd: 300 is 100 first visits, or about 10 phones each opening a big hub, in the same minute from one address. 120 would be 4 such phones. It should rise as routes are added, since a hub then lists more of them.

**To change it,** or to read how often it answers 429: `docs/operations.md`, "A commuter or a script is being refused (429)".

## /data/signboards/*

The signboards the commuter's card shows (`src/features/routes/cards/trip-facts.ts`, `publishedSignboard`),
in `src/signboards.ts`:

- **A board** (`<uuid>.svg`, a GET or HEAD) is read from the R2 bucket `para-signboards`, bound as
  `SIGNBOARDS` in `wrangler.jsonc` for production only. A 304 answers only an `If-None-Match` that names the
  stored board.
- **Not in the bucket**, or R2 can't be read, it is the file in `dist/data/signboards/`, while boards are still
  there.
- **A Preview has no binding**, on purpose: a binding can write, and a Preview runs unreviewed code. It serves
  the file in `dist/`, and a board it lacks is fetched from production (`para.ph`, a plain GET
  with no cookie). Only a 200 SVG is passed on.
- **In none of these**, it is a 404, never the map's page: the offline worker must not keep that page as a
  board.
- **Anything else in the folder** (its `LICENSE.md`) is the site's file. A name that isn't there is a 404.

Cloudflare applies `public/_headers` only to the files it serves itself, never to an answer this script makes,
so `signboards.ts` sets the folder's headers (the `/*` rule and the `/data/signboards/*` rule: the sandbox
content policy and `immutable`) on everything it serves. `tests/unit/site-signboards-test.mjs` holds them equal
to `public/_headers`. Change both together.

## /api/report

A POST of JSON, checked in this order. A production version's own address takes none (A production version's own
address, below).

1. **Method and type:** only a POST of JSON is read. Anything else is 405 or 415.
2. **Rate limit:** the `REPORT_LIMIT` binding allows 5 reports a minute from one sender, or 429 `too_many`.
   The sender's address is passed only to that binding, in Cloudflare's memory. It is never stored or logged
   (Q196).
3. **Size:** a body over 4 KB is 413. It is read piece by piece and dropped past that
   (`src/bounded-body.ts`), whatever size it says it is.
4. **Shape:** the same schema the page uses (`src/features/routes/model/route-report-schema.ts`), or 400
   `bad_request`.
5. **Turnstile:** checked with Cloudflare's siteverify, or 403 `not_verified`. The sender's address is not sent.
6. **The database:** `report.submit_route_report`, connected as `report_sender` with the `postgres` driver,
   through the `REPORT_DB` Hyperdrive binding (`src/submit.ts`).
   - Its answer comes back as the code, with its status:
     - `sent` 201;
     - `bad_kind`, `bad_note`, `unknown_route` 422;
     - `busy`, `route_full` 429;
     - `full` 503.
   - If the database cannot be reached, the answer is 503 `unavailable`.

Nothing logs the body, the token or the database's error.

## /api/errors

The anonymous reports the public map and the studio send when something fails (`src/errors.ts`; the plan is
`.scratch/error-reports/spec.md`, the decision ADR 0020). A POST of JSON, sent as text by `sendBeacon`,
checked in this order:

1. **Method:** only a POST, or 405.
2. **Host:** the channel the report is kept under (`src/shared/config/report-channel.ts`). A host with none is
   answered 204, and nothing is kept.

   | Host | Channel |
   | --- | --- |
   | `para.ph`, `para.para-ph-info.workers.dev` | none for now; `production` once the privacy policy names error reports (`PRODUCTION_CHANNEL`) |
   | `staging-para.para-ph-info.workers.dev` | `staging` |
   | any other `<name>-para.para-ph-info.workers.dev` | `preview` |
   | the old address, a local server, any other name | none |
   | a production version's own address (A production version's own address, below) | none |

3. **Type:** `text/plain` or `application/json`, or 415.
4. **Same site:** a `Sec-Fetch-Site` other than `same-origin` is 403. No header is let through: curl and old
   browsers send none.
5. **Bots:** a user-agent that is empty, or names itself a bot, crawler, spider or headless browser, is answered
   204, and nothing is kept.
6. **Rate limits:** `ERROR_LIMIT` allows 60 requests a minute from one address, since many phones share one,
   and `ERROR_ALL_LIMIT` 120 a minute from everyone at each Cloudflare location. Past either, 429. The address
   is passed only to the first, in Cloudflare's memory, and is never stored or logged (Q196).
7. **Size:** a body over 8 KB is 413, read as `/api/report`'s is.
8. **Shape:** 1 to 5 notes (`src/shared/lib/error-report-schema.ts`, the schema the page's types come from), or
   400.
9. **The write:** each note is scrubbed again (`src/shared/utils/error-scrub.ts` and `error-stack.ts`), given its
   fingerprint (32 hex characters of SHA-256) and written to Analytics Engine. The answer waits for the
   fingerprint, not for the write. The answer is 204 with no body.

If a binding is missing, or the write or a limit fails, the answer is 204 and nothing is kept.

**What is written** (`src/error-point.ts`), to the dataset `para_errors` in production and
`para_errors_preview` on staging and every Preview, kept three months: the fingerprint; the channel, page, kind,
error name, scrubbed message and stack, build, browser and system family with their major versions, and the
coarse device class; how often it happened, and how long after opening. The graphics family and whether the
browser's zoom had changed are written for map failures only. **Never written or logged:** the
address, the user-agent string, cookies, the country, the page's address, or the body as it came.

**Anyone can send a report,** so nothing read back from the dataset is to be trusted as the page's own words.

The owner's steps for it:

1. **Before this is merged:** Cloudflare (the Para account) → Workers & Pages → **Analytics Engine**; if it offers
   to set it up, accept. Until then a deploy with the binding may be refused. The datasets are made by the first
   report.
2. **The emergency stop, made and left off:** Cloudflare → `para.ph` → Security → WAF → Custom rules → Create: name
   "Stop error reports", URI Path equals `/api/errors`, action Block, then turn it off. Turned on, it stops
   every report to `para.ph` before the Worker runs. The `workers.dev` addresses are not covered.

## /api/counts

The anonymous usage counts the apps and the public map send (`src/counts.ts`; the plan is `.scratch/kpi/spec.md`,
the decision ADR 0024). The public map sends them as it is left (`src/app/public-map/usage-counts/`). A POST of JSON, one note to a request, as `application/json` or,
from `sendBeacon`, as text, checked in this order:

1. **Method:** only a POST, or 405.
2. **Host:** the channel the note is kept under (`src/shared/config/report-channel.ts`). A host with none is
   answered 204, and nothing is kept.

   | Host | Channel |
   | --- | --- |
   | `para.ph` | none for now; `production` once the published privacy policy names usage counts (Turning production's counts on, below) |
   | `staging-para.para-ph-info.workers.dev` | `staging` |
   | any other `<name>-para.para-ph-info.workers.dev` | `preview` |
   | `para.para-ph-info.workers.dev`, the old address, a local server, any other name | none, whatever the switch says: the stop below can't cover them |

   A production version's own address keeps nothing (A production version's own address, below).

3. **Type:** `text/plain` or `application/json`, or 415.
4. **Same site:** a `Sec-Fetch-Site` other than `same-origin` is 403. No header is let through: the apps send none.
5. **Bots:** a user-agent that is empty, or names itself a bot, crawler, spider or headless browser, is answered
   204, and nothing is kept.
6. **Rate limits:** `COUNT_LIMIT` allows 30 requests a minute from one address, an IPv6 one cut to its /64
   (`callerKey`, `workers/tiles/src/rate-limit.ts`), and `COUNT_ALL_LIMIT` 600 a minute from everyone at each
   Cloudflare location. Past either, 429. The address is passed only to the first, in Cloudflare's memory, and is
   never stored or logged (Q196).
7. **Size:** a body over 1 KB is 413, read as `/api/report`'s is.
8. **Shape:** the spec's fields (`src/shared/lib/usage-note-schema.ts`), or 400. Each is a whole number with a
   ceiling, a real date, a version or a value from a fixed list, so none can hold a word, a place or an id. A
   field the source doesn't send is refused from it, and one the schema doesn't know is dropped.
9. **The day,** in Manila, or 400: the app's is over and no more than 30 days back, the website's is today or
   yesterday (`src/count-day.ts`).
10. **The write:** one row. The answer is 204 with no body, and doesn't wait for the write.

If a binding is missing, or the write or a limit fails, the answer is 204 and nothing is kept.

**What is written** (`src/count-point.ts`), to the dataset `para_counts` in production and `para_counts_preview`
on staging and every Preview, kept three months: the channel and the note's own fields, by the spec's columns.
**Never written or logged:** the address, the user-agent string, cookies, the country, or the body as it came.

**The promise to the apps:** an app in a store sends its shape for months. So shape 1 only gains fields, each one
optional, and is read for as long as a store version sends it. A change that can't be made that way takes a new
`schema` number, read beside 1. An app deletes a note on 204, 400, 413 or 415, and keeps it on any other answer, so
those four can't change their meaning either.

**Anyone can send a note,** so a number can be forged; the ceilings and the limits bound it.

**Turning production's counts on.** Only in the pull request that publishes a privacy policy naming usage counts,
and never before. In it:

1. In `src/shared/config/report-channel.ts`, `PRODUCTION_COUNT_CHANNEL` from `null` to `'production'`. That line is
   the whole switch. The error reports have their own, `PRODUCTION_CHANNEL`, and neither moves the other.
2. Three tests hold it off, and fail until they say otherwise: "production keeps no usage counts while its switch is
   off" (`tests/unit/report-channel-test.mjs`), `para.ph` in the list of hosts that keep nothing
   (`tests/unit/counts-worker-test.mjs`), and production among the ways of being off
   (`tests/unit/usage-counts-test.mjs`).
3. The `para.ph` row of the table above.

It takes effect when that change is released to `main`. Back to `null` and released, production keeps nothing new;
what it kept goes after three months.

The owner's step for it, before production is turned on: **the emergency stop, made and left off.** Cloudflare →
`para.ph` → Security → WAF → Custom rules → Create: name "Stop usage counts", URI Path equals `/api/counts`, action
Block, then turn it off. Turned on, it stops every note to `para.ph` before the Worker runs, and the apps keep
theirs. Analytics Engine is on already, and the datasets are made by the first note.

## A production version's own address

Each production version has an address that looks like a Preview's (`<version>-para.para-ph-info.workers.dev`)
but runs with production's bindings. The name can't tell them apart, so `wrangler.jsonc` sets `IS_PREVIEW` under
`previews` alone, and where it is missing (`isVersionAddress`, `src/hosts.ts`) such an address keeps nothing:
`/api/errors` and `/api/counts` answer 204, and `/api/report` answers 503 `unavailable`, as on a Preview.

## The owner's steps, for the route report

These run only after the route_report migration is applied (`supabase/apply/README.md`, "Applying route_report",
steps 1–4).

1. **Give the role a password** in the Supabase SQL editor. Use a long random one, and never put it in a file:
   `alter role report_sender with login password '<generated>';`
2. **Make the Worker's encrypted way in: Hyperdrive.** A Worker checks a database's certificate against public
   authorities, and Supabase signs its own (the pooler's chain ends at "Supabase Root 2021 CA"), so a Worker can
   reach it only unencrypted. Hyperdrive, inside Cloudflare, holds the connection instead, encrypted and checked
   against Supabase's root. From the repo root, logged in with `npx wrangler login`:
   - Supabase → Project Settings → Database → SSL Configuration → **Download certificate** (`prod-ca-2021.crt`).
   - `npx wrangler cert upload certificate-authority --ca-cert prod-ca-2021.crt --name supabase-root`; note the id
     it prints. One upload serves every Hyperdrive configuration.
   - Copy the connection string: Project Settings → Database → Connection string → **Direct connection** (port
     5432, user `report_sender`), or **Session pooler** (port 5432, user `report_sender.<project-ref>`) if the
     project has no IPv4 address, with the password from step 1. Not the transaction pooler: Hyperdrive pools
     itself.
   - `npx wrangler hyperdrive create para-reports --connection-string="<that string>" --ca-certificate-id <the id>
     --sslmode verify-full --caching-disabled --origin-connection-limit 5`. Caching off is required: a cached
     `select` of `report.submit_route_report` would answer without sending the report. The connection limit is
     Hyperdrive's smallest, under the role's own: Hyperdrive opens about 20 by default and its limit is soft, so
     the role's limit (5 in the route_report migration, draft #909) must be raised to 10 when that is applied,
     or a burst fails with "too many connections for role" and every report answers `unavailable`.
   - Send the Hyperdrive id it prints (not a secret) for a small PR that adds
     `"hyperdrive": [{ "binding": "REPORT_DB", "id": "<id>" }]` to `wrangler.jsonc`. No CI job runs
     `wrangler dev`; whoever does, once the binding is there, gives it a local database with
     `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_REPORT_DB` (or `localConnectionString` on the binding).
3. **Set the secret** on the Worker: Cloudflare → Workers & Pages → **para** → Settings → Variables and Secrets →
   **Add**, type **Secret**, for production: `TURNSTILE_SECRET_KEY`, the secret key of the Turnstile widget whose
   site key the public page uses (Cloudflare → Turnstile → the widget → Settings). A Preview (staging among
   them) has no Hyperdrive binding, so reports there answer `unavailable`.
4. **Deploy** (the next push to the branch does it), then check:
   `curl -s -X POST https://para.ph/api/report -H 'content-type: application/json' -d '{}'`
   should answer `{"code":"bad_request"}`. Until the binding and the secret are both there, every report answers
   503 `unavailable`, and the rest of the site is unaffected.
5. **Turn on Enforce SSL** once every connection to the database is encrypted: Supabase → Project Settings →
   Database → SSL Configuration → **Enforce SSL on incoming connections**. The database then refuses any
   connection that is not encrypted, whatever a connection string says. Turning it on restarts the database for
   a moment.

To stop reports at once without a deploy: `alter role report_sender nologin;` in the SQL editor. Reports then
answer `unavailable`.

## Run the checks

From the repo root:

- `npm run typecheck`, which includes `tsc -p workers/site`;
- `npm run test:unit`, which runs `tests/unit/report-worker-test.mjs`, `report-stand-in-test.mjs`,
  `route-report-schema-test.mjs`, `site-worker-test.mjs`, `site-signboards-test.mjs`,
  `site-old-address-test.mjs`, `site-retiring-contribute-worker-test.mjs`, `report-database-tls-test.mjs`,
  `counts-worker-test.mjs`, `usage-note-schema-test.mjs`, `errors-worker-test.mjs`, `error-scrub-test.mjs`, `error-stack-test.mjs`, `error-fingerprint-test.mjs`,
  `browser-family-test.mjs`, `report-channel-test.mjs` and `rate-limit-test.mjs`;
- `npm run lint` and `npm run format:check`.

`tests/e2e/report-stand-in.mjs` serves this handler on a loopback address for the commuter's report tab's suite.
