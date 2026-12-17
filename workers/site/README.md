# para (the site's Worker)

The Worker that serves the site, `para` (`wrangler.jsonc` at the repo root). Every address is served from
`dist/` as before. Only `/api/*`, `/app`, `/app/*` and `/data/signboards/*` run this script
(`run_worker_first`). It answers one address, `/api/report`, a commuter's route report, redirects `/app` and
everything under it to the map (302): the download page that was there is gone, and old links and the
posters' QR codes still land somewhere. It serves the published signboards (below). Its record and ADR are in
open draft PR #909, not yet merged;
ADR 0010 is now another decision, so #909's ADR takes the next free number, 0012, when it resumes.

## /data/signboards/*

The signboards the commuter's card shows (`src/features/routes/cards/trip-facts.ts`, `publishedSignboard`),
in `src/signboards.ts`:

- **A board** (`<uuid>.svg`, a GET or HEAD) is read from the R2 bucket `para-signboards`, bound as
  `SIGNBOARDS` in `wrangler.jsonc` for production only. A 304 answers only an `If-None-Match` that names the
  stored board.
- **Not in the bucket**, or R2 can't be read, it is the file in `dist/data/signboards/`, while boards are still
  there.
- **A Preview has no binding**, on purpose: a binding can write, and a Preview runs unreviewed code. It serves
  the file in `dist/`, and a board it lacks is fetched from production (`www.para-commute.org`, a plain GET
  with no cookie). Only a 200 SVG is passed on.
- **In none of these**, it is a 404, never the map's page: the offline worker must not keep that page as a
  board.
- **Anything else in the folder** (its `LICENSE.md`) is the site's file. A name that isn't there is a 404.

Cloudflare applies `public/_headers` only to the files it serves itself, never to an answer this script makes,
so `signboards.ts` sets the folder's headers (the `/*` rule and the `/data/signboards/*` rule: the sandbox
content policy and `immutable`) on everything it serves. `tests/unit/site-signboards-test.mjs` holds them equal
to `public/_headers`. Change both together.

## /api/report

A POST of JSON, checked in this order:

1. **Method and type:** only a POST of JSON is read. Anything else is 405 or 415.
2. **Rate limit:** the `REPORT_LIMIT` binding allows 5 reports a minute from one sender, or 429 `too_many`.
   The sender's address is passed only to that binding, in Cloudflare's memory. It is never stored or logged
   (Q196).
3. **Size:** a body over 4 KB is 413.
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

## The owner's steps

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
   `curl -s -X POST https://para-commute.org/api/report -H 'content-type: application/json' -d '{}'`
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
  `route-report-schema-test.mjs`, `site-worker-test.mjs`, `site-signboards-test.mjs` and
  `report-database-tls-test.mjs`;
- `npm run check`.

`tests/e2e/report-stand-in.mjs` serves this handler on a loopback address for the commuter's report tab's suite.
