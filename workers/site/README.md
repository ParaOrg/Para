# para (the site's Worker)

The Worker that serves the site, `para` (`wrangler.jsonc` at the repo root). Every address runs this script
first (`"run_worker_first": true`) and is served from `dist/` as before, but for what follows. It answers
`/api/report`, a commuter's route report, and `/api/vote` and `/api/session/refresh`, a signed-in
commuter's vote on a route (ADR 0017, below), on every host; it redirects `/app` and everything under it
to the map (302): the download page that was there is gone, and old links and the posters' QR codes still
land somewhere. It serves the published signboards (below). On the production site it shows Coming soon
(below). The report's record was draft PR #909, superseded before it was accepted by ADR 0017's votes;
`/api/report` waits for its own removal.

## Coming soon, on the production site

Para is not out yet. On every host but a Preview's (`<name>-para.para-ph-info.workers.dev`, staging's among
them) and a local server's, so on `www.para-commute.org`, `para-commute.org`, `para.para-ph-info.workers.dev`
and any other name that reaches the Worker, a trailing dot included (`src/coming-soon.ts`):

- **Every page** (an HTML answer) is answered with `public/coming-soon/index.html` at its own address, 200,
  with `X-Robots-Tag: noindex`, but for `/studio/`, `/contribute/` and `/coming-soon/` themselves. An
  address with no file, which the map's page answers, is Coming soon too, under any folder.
- **`/sw.js`** is the retiring worker (`src/retiring-worker.ts`): a phone that installed the map finds it at
  its next update check, and it deletes the map's stores, removes itself and reloads the map's open tabs
  onto Coming soon. The contributor page's worker and stores, and the editor's open tabs, are left alone.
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

## /api/vote

A signed-in commuter's answer to "Is this route right?" (ADR 0017), in `src/vote.ts`. A POST of JSON,
`{ routeId, answer }` with `answer` one of `yes`, `maybe`, `no`, and the contributor page's access token as
`Authorization: Bearer <token>`. Checked in this order:

1. **Method and type:** only a POST of JSON is read. Anything else is 405 or 415.
2. **Address guard:** the `VOTE_LIMIT` binding allows 60 a minute from one address (keyed `vote:<address>`), or
   429 `too_many`. Loose on purpose: Philippine carriers put many phones behind one address. The address is
   passed only to that binding, never stored or logged.
3. **A token at all:** no bearer token is 401 `not_signed_in`.
4. **Size:** a body over 1 KB is 413, counted as it arrives, so a body that hides its length is stopped there.
5. **Shape:** the schema the page uses (`src/features/routes/model/route-vote-schema.ts`), or 400 `bad_request`.
   Who votes is never in the body: it is the token's account.
6. **The token** (`src/access-token.ts`): an ES256 signature by a key in the project's public key set
   (`<project>/auth/v1/.well-known/jwks.json`, read by `src/signing-keys.ts` and kept 10 minutes in memory), issued
   by the project (`iss`), `role` and `aud` `authenticated`, with a `session_id`. A good token past its `exp` is
   401 `session_expired`: the page refreshes and sends again. A good, current token that still says anonymous is
   401 `session_anonymous`: a phone that has just made its account holds one until its next renewal, so the page
   refreshes once, and treats the phone as not signed in if it comes back so again. Any other is 401
   `not_signed_in`. HS256 (the legacy shared secret) is never accepted. The key set unreadable is 503
   `unavailable`; a set read within the hour keeps serving while the project's cannot be read.
7. **Account limit:** the `VOTE_ACCOUNT_LIMIT` binding allows 10 a minute from one account (keyed by its id, once
   the token is good), or 429 `too_many`.
8. **The database:** `vote.cast_route_vote`, connected as `vote_sender` with the `postgres` driver through the
   `VOTE_DB` Hyperdrive binding (`src/cast-vote.ts`; no binding is 503 `unavailable`). It checks the account is
   still there, no anonymous phone and not banned, and that the sign-in the token names has not been signed out.
   Its answer comes back as the code:
   - `saved` 200 (a new vote, a changed one, or the same answer again);
   - `not_signed_in` 401; `bad_answer`, `unknown_route` 422;
   - `slow_down` 429 (one account: 10 routes a minute, 200 a day), `busy` 429 (everyone: 300 a minute);
   - `full` 503 (20,000 a day, or 200,000 votes kept).
   - The database or a rate limiter out of reach is 503 `unavailable`.

Nothing logs the body, the token, who sent it or the database's error.

## /api/session/refresh

Renews the contributor page's session for the public map, which carries no Supabase client (`src/session-refresh.ts`).
A POST of JSON, `{ refreshToken }`, the stored session's refresh token: a short URL-safe string (Supabase's are 12
characters today; 8 to 512 of `A-Z a-z 0-9 . _ ~ + / = -` are taken), or 400 `bad_request` without asking Supabase.
The `REFRESH_LIMIT` binding allows 30 a minute from one address (keyed `refresh:<address>`), fewer than votes: each
asks Supabase Auth, whose own per-address limit every voter behind Cloudflare shares. The Worker asks Supabase Auth
(`<project>/auth/v1/token?grant_type=refresh_token`, with the publishable key) and answers:

- 200 `{ code: "refreshed", session }`: the whole new session, as Supabase answered it, asked only for its two
  tokens: Supabase has spent the old refresh token by then, so refusing the answer would lose the session. The page writes it back under
  `para.contributor-auth`, where the contributor page's client keeps it, as that client stores it. Supabase spends a
  refresh token once it is used, so this is what keeps the contributor page signed in.
- 401 `not_signed_in`: a token Supabase no longer knows (signed out, spent, the account gone).
- 429 `too_many`: this binding's limit, or Supabase Auth's own.
- 400 `bad_request`, 405, 413, 415 as above; 503 `unavailable` when Supabase or the limiter does not answer as
  expected. On a 503 or no answer at all, the page retries once, straight away, with the same token: Supabase takes
  a just-spent token again within its reuse window (10 seconds), answering with the session it was renewed into.

Nothing logs a token.

## The owner's steps for votes

These run only after the route_vote migration is applied (`supabase/apply/README.md`, "Applying route_vote").

1. **Confirm the project signs with its ECC key.** Supabase → Project Settings → JWT Keys: the ECC (P-256) key
   must be the **Current** key, not Standby. The project's public key set lists one ES256 key (checked 2026-12-17),
   but a standby key is listed there too before it signs, so only the dashboard says which one signs. While the
   legacy JWT secret signs, every vote answers 401 `not_signed_in`. If it does: **Rotate keys**; signed-in people
   stay signed in.
2. **Give the two roles passwords** in the Supabase SQL editor. Long random ones, different, never in a file:
   `alter role vote_sender with login password '<generated>';` and
   `alter role vote_counter with login password '<another>';`
3. **Make the Worker's encrypted way in: Hyperdrive.** A Worker checks a database's certificate against public
   authorities, and Supabase signs its own (the pooler's chain ends at "Supabase Root 2021 CA"), so a Worker can
   reach it only unencrypted. Hyperdrive, inside Cloudflare, holds the connection instead, encrypted and checked
   against Supabase's root. From the repo root, logged in with `npx wrangler login`:
   - Supabase → Project Settings → Database → SSL Configuration → **Download certificate** (`prod-ca-2021.crt`).
   - `npx wrangler cert upload certificate-authority --ca-cert prod-ca-2021.crt --name supabase-root`; note the id
     it prints.
   - Copy the connection string: Project Settings → Database → Connection string → **Direct connection** (port
     5432, user `vote_sender`), or **Session pooler** (port 5432, user `vote_sender.<project-ref>`) if the project
     has no IPv4 address, with `vote_sender`'s password. Not the transaction pooler: Hyperdrive pools itself.
   - `npx wrangler hyperdrive create para-votes --connection-string="<that string>" --ca-certificate-id <the id>
     --sslmode verify-full --caching-disabled --origin-connection-limit 5`. Caching off is required: a cached
     `select` of `vote.cast_route_vote` would answer `saved` without voting. The pool is Hyperdrive's smallest,
     under the 10 `vote_sender` allows (the migration): Hyperdrive opens about 20 by default and its limit is
     soft, and past the role's limit every vote would answer `unavailable`.
   - Send the Hyperdrive id it prints (not a secret) for a small PR that adds
     `"hyperdrive": [{ "binding": "VOTE_DB", "id": "<id>" }]` to `wrangler.jsonc`. Until then every vote answers
     503 `unavailable`. No CI job runs `wrangler dev`; whoever does, once the binding is there, gives it a local
     database with `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_VOTE_DB` (or `localConnectionString` on the
     binding). `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and the `VOTE_LIMIT`, `VOTE_ACCOUNT_LIMIT` and
     `REFRESH_LIMIT` bindings come with the deploy (`wrangler.jsonc`).
4. **Set the publish's secret:** copy the **Transaction pooler** string (port 6543) with
   `vote_counter.<project-ref>` and its password. GitHub → Settings → Environments → **publish** → Environment
   secrets → **Add**: `VOTE_COUNTS_DATABASE_URL`, that string; and the publish workflow's step "Publish the map"
   passes it in its `env` (a change to `.github/workflows/publish-map.yml`, made on its own). The publish asks for
   TLS in its code (`ssl: 'require'`, whatever the string says); it encrypts but does not check the certificate,
   since the runner does not hold Supabase's root. Until both are there the publish keeps the last file's votes,
   which is none, and says so in its log.
5. **Deploy** (the next push to `main`), then check:
   `curl -s -X POST https://www.para-commute.org/api/vote -H 'content-type: application/json' -d '{}'`
   should answer `{"code":"not_signed_in"}`. Until the binding is there every vote answers 503 `unavailable`, and
   the rest of the site is unaffected.

Then Enforce SSL, the report's step 5 above, once both Hyperdrive bindings are in place. A Preview (staging
among them) has no rate-limit binding and no Hyperdrive, so votes there answer 503. To stop votes
at once without a deploy: `alter role vote_sender nologin;`. To stop the publish reading counts:
`alter role vote_counter nologin;` (it then keeps the last file's).

## Run the checks

From the repo root:

- `npm run typecheck`, which includes `tsc -p workers/site`;
- `npm run test:unit`, which runs `tests/unit/report-worker-test.mjs`, `report-stand-in-test.mjs`,
  `route-report-schema-test.mjs`, `site-worker-test.mjs`, `site-signboards-test.mjs`, `report-database-tls-test.mjs`,
  `site-vote-test.mjs`, `site-access-token-test.mjs`, `site-session-refresh-test.mjs`, `site-json-request-test.mjs`
  and `vote-database-tls-test.mjs`;
- `npm run check`.

`tests/e2e/report-stand-in.mjs` serves this handler on a loopback address for the commuter's report tab's suite.
