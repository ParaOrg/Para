# Operations

How Para runs day to day: where each piece lives, what it costs, what renews when, what to do when something breaks, how to restore a backup, and how to keep the accounts safe.

Written 2026-10-28 from the repo and from what the hub checked live that day. Anything the repo could not confirm says **(owner to confirm)**. No secret value is written here: only the place a secret is kept.

## Where everything lives

| Service and account | What Para keeps there | Who signs in | Where its keys and secrets are kept |
| --- | --- | --- | --- |
| **GitHub**, organisation `ParaOrg`, repository `Para` (public) | The code; the published map in `public/data/`, committed by the nightly publish when the map changes; the workflows; the contributor app's releases (`para-contributor.apk` and `latest.json` on GitHub Releases, ADR 0006); the backup's public key (`.github/backup/owner-public-key.asc`); the encrypted app signing key (`android/release-key.p12.enc`) | The owner (admin) (owner to confirm: any other member) | Environment `publish`, `main` only: `PUBLISH_DEPLOY_KEY` and `PUBLISH_DATABASE_URL`, `publish_reader`'s address (publish-map.yml; optional until `close_map_reads` is applied, `.scratch/close-database-reads/spec.md`), and `SIGNBOARDS_R2_ENDPOINT`, `SIGNBOARDS_R2_ACCESS_KEY_ID`, `SIGNBOARDS_R2_SECRET_ACCESS_KEY` for the upload of the signboards to `para-signboards`, a name the script and `wrangler.jsonc` hold, not a secret (`scripts/publish/upload-boards.sh`, ADR 0016). Environment `backup`, `main` only: `BACKUP_DATABASE_URL`, `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (backup.yml). Until the change that names these environments reaches `main`, the same values are also repository secrets; they are deleted after it (`docs/agents/main-protection.md`). Environment `tiles`: `TILES_R2_ENDPOINT`, `TILES_R2_ACCESS_KEY_ID`, `TILES_R2_SECRET_ACCESS_KEY`, `TILES_R2_BUCKET` (tiles.yml). Environment `app-release`: `PARAPO_KEY_PASSPHRASE` (contributor-app.yml, make-app-signing-key.yml). Repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (deploy.yml, deploy-tiles.yml; see How the site deploys). The repository secret `CLOUDFLARE_ANALYTICS_TOKEN` (error-reports.yml), a token that can only read analytics, for the error reports' alarms: the owner makes it (Rotating a key), and until then each run ends green with a notice. The deploy key "Nightly publish" (Settings → Deploy keys, `docs/agents/main-protection.md`) |
| **GitHub**, organisation `ParaOrg`, repository `para-numbers` (**private**). Planned: the owner makes it (`.scratch/kpi/spec.md`, "What the owner does") | The weekly usage digest (ADR 0024): one small workflow, `usage-digest.yml`, and the issues it writes, nothing else. It is a repository of its own because this one is public, and so are its issues, workflow runs and logs. **No number from a digest is written in this repository,** totals and shares included: not in a ticket, a plan, a pull request, a commit or a release note. Only the decision is, such as "2 seconds stays" | The owner, and only the people who may see the numbers | Its own repository secrets: `CLOUDFLARE_ANALYTICS_TOKEN`, a token of its own ("Para usage digest (read)") that can only read analytics, and `CLOUDFLARE_ACCOUNT_ID` |
| **Cloudflare, the Para account** | The zones `para.ph`, the site's address, and `para-commute.org`, the old address, kept as a redirect only until it lapses (both on the Free plan). The `para` Worker: the site from `dist/` (`wrangler.jsonc`), deployed from GitHub Actions (`deploy.yml`): production from `main`, a preview per pull request and for `staging`. The `para-tiles` Worker (`workers/tiles/wrangler.jsonc`), deployed by `deploy-tiles.yml` when `workers/tiles/` changes. Each of the two has a limit on what one address may ask for (`DATA_LIMIT`, `TILES_LIMIT`; A commuter or a script is being refused). The R2 bucket `parapo-tiles` (the tiles, styles, sprite and glyphs). The R2 bucket `para-signboards` (the published signboards, which the `para` Worker serves at `/data/signboards/`; ADR 0016). The backup's R2 bucket (its name is the secret `R2_BUCKET`). Planned for the error reports (ADR 0020), each there only once its ticket or owner step is done: the Analytics Engine datasets `para_errors` (production) and `para_errors_preview` (staging and every Preview), made by the first report; the `para` Worker's rate limits `ERROR_LIMIT` (one address) and `ERROR_ALL_LIMIT` (everyone); and the WAF rule "Stop error reports" on the `para.ph` zone, kept off (Error reports are flooding). For the usage counts (ADR 0024): the Analytics Engine datasets `para_counts` (production, which keeps none until the privacy policy names them: `workers/site/README.md`, /api/counts) and `para_counts_preview` (staging and every Preview), each made by its first note; the `para` Worker's rate limits `COUNT_LIMIT` (one address) and `COUNT_ALL_LIMIT` (everyone); and, once the owner makes it, the WAF rule "Stop usage counts" on the `para.ph` zone, kept off (Usage counts are flooding) | The owner | R2 API tokens, one per bucket (backup.yml and tiles.yml headers), and the Workers API token the deploys use ("Edit Cloudflare Workers"); their values are only in the GitHub secrets above. Workers Builds is connected to `para` again and is not meant to be: GitHub Actions deploys both Workers. Disconnecting it is an open owner step (How the site deploys) |
| **Cloudflare, the old Villaralvorovic2 account** | The Turnstile widget (its site key is in `.env.production` and `.env.apk`), once the old `parapo` Worker too, which the owner deleted on 2026-11-23 with `parapo-studio-review-preview` (`docs/operations/retire-old-site.md`) | The owner | Turnstile's secret key is in Supabase's Auth settings and the `para` Worker's secret `TURNSTILE_SECRET_KEY` (the route report); never in the repo. Until the owner deletes it, the `waitlist` Edge Function holds a copy too (`supabase/apply/README.md`, "Ending the waitlist") |
| **Supabase**, project in Singapore (named in the consent wording, `src/features/contribute/consent/consent-panel.tsx`; the screen is off while the owner redesigns it, ADR 0004) | The database: the route tables, drafts and review, the contributors and their rides; Auth (editors, contributors, anonymous phones); the public Storage bucket `signboards` (`features/studio/data/signboards.ts`) | The owner (owner to confirm: any other dashboard member) | The project URL and publishable key are public (`.env.production`). The `backup_reader` role's password is only inside the secret `BACKUP_DATABASE_URL`, and `publish_reader`'s only inside `PUBLISH_DATABASE_URL`. The service and database passwords: the owner's password manager (owner to confirm) |
| **The registrar of `para.ph`** (owner to confirm which) | The registration of `para.ph`. Nameservers point at Cloudflare | The owner | The owner's password manager (owner to confirm) |
| **Namecheap** | The registration of `para-commute.org`, the old address, until it expires on 2027-12-23. Nameservers point at Cloudflare | The owner | The owner's password manager (owner to confirm) |
| **Resend** | Sends the password-reset email, and the sign-up's confirmation code where "Confirm email" is on, as Supabase Auth's SMTP, from an address at `para.ph`. Its DKIM record (`resend._domainkey`) and the `send` MX and TXT records are in the `para.ph` zone's DNS. The older ones in the `para-commute.org` zone go with that domain | The owner | Its API key is in Supabase's SMTP settings (owner to confirm) |
| **The owner's own computer and password manager** | The backup's private GPG key (never on GitHub, R2 or Supabase); the app key passphrase; recovery codes | The owner | Password manager and an offline copy (backup.yml step 3) |
| **Facebook** | The page the consent wording links as the way to reach the owner (`src/features/contribute/consent/consent-panel.tsx`; the screen is off while the owner redesigns it, ADR 0004) | The owner | (owner to confirm) |
| **The privacy policy** | Para's privacy policy, a document the owner holds; not in the repo | The owner | – |
| **Services Para uses without an account** | OpenStreetMap data through Geofabrik's extract and Planetiler (tiles.yml), and through Geofabrik's Philippines extract, cut to the map's panning box, for place search's landmark file, the footbridges and the establishment files (landmarks.yml); Overture Maps' public Places release on S3, read anonymously by the same monthly run for the Overture place files (`scripts/overture/pull.py`, duckdb from pip); OpenFreeMap's styles, sprite and glyphs, copied monthly (`scripts/tiles/fetch-assets.mjs`); the public OSRM demo router for the studio's snapping; Esri and AWS's elevation tiles for the studio's Satellite and Terrain designs (`studio-basemaps.ts`) | – | – |
| **Google Play and Apple** | Nothing yet. One app with three tabs (Map, Record, Account) is planned for both stores (ADR 0008, amended 2026-12-17), as native apps from the repository `ParaOrg/para-mobile`, Android first, with Record staying on the website for now (ADR 0023); today the contributor app is a direct download (ADR 0006) | – | – |

The addresses, since the move to `para.ph` (`.scratch/para-ph-domain/README.md`). Each is a Workers route or a Redirect Rule in the dashboard, with a proxied AAAA record to `100::` where a Worker answers (`para.ph`, `www.para.ph` and `tiles.para.ph` each need one), and Always Use HTTPS on in both zones (owner step O10 turns it on):

- `para.ph`: the `para` Worker, through a Workers route on the `para.ph` zone (`para.ph/*` → `para`). Para is not out yet, so it shows Coming soon in the map's place, and its `/sw.js` retires a map a phone installed earlier; `/studio/` (behind Cloudflare Access) and `/contribute/` (unlisted, ADR 0019) work as ever, and staging and every Preview show the map (`workers/site/README.md`, Coming soon). `public/robots.txt` disallows nothing, so crawlers can read Coming soon's `noindex` and drop the map's old listings.
- `www.para.ph`: a Redirect Rule to `para.ph`, path and query kept.
- `tiles.para.ph`: the `para-tiles` Worker, through a Workers route (`tiles.para.ph/*` → `para-tiles`).
- `www.para-commute.org`, the old address: still the `para` Worker, through its route on the `para-commute.org` zone. It sends every page to `para.ph` with the same path and query, keeps serving files, `/data/` among them, for the Android apps from before the move, and answers `/sw.js` and `/contribute/sw.js` with workers that retire the old offline copies (`workers/site/README.md`, The old address).
- `para-commute.org`: a Redirect Rule to `https://para.ph`, path and query kept (owner step O17 sets the target; until then it goes to `www.para-commute.org`).
- `tiles.para-commute.org`: still the `para-tiles` Worker, for 3 months after the move, then its route and record are removed.
- `osm.para-commute.org`: the copy of the map extract that our GitHub builds read (`scripts/osm-mirror/`, `osm-mirror.yml`). It must move to `para.ph` before the old domain lapses (Renewals).

The redirects answer 302 for the first week after the move, then 301. The old domain is kept as a redirect only, until it expires on 2027-12-23; then it lapses (the owner, 2026-12-18).
- Staging: `staging-para.para-ph-info.workers.dev`, the `para` Worker's Preview named `staging` (`wrangler preview`), deployed by `deploy.yml` on every push to `staging`. The old account's `staging-parapo.villaralvorovic2.workers.dev` is gone: the owner deleted its Worker on 2026-11-23, and the address answers 404.

## Costs and limits

| Service | Plan | Free allowance, and what happens at the limit | Source and date |
| --- | --- | --- | --- |
| Cloudflare Workers | Workers Paid, $5 a month (the owner subscribed the Para account on 2026-12-18) | 10 million requests a month included across the account's Workers, then $0.30 a million; no daily cap. Static assets (the site's `dist/`) are free and unlimited, except that the `para` Worker runs first for every address (`wrangler.jsonc`, `"run_worker_first": true`, for Coming soon), so every file of the site is a Worker request too. The included requests are shared between the site Worker and the tiles Worker | Cloudflare's Workers pricing page, read by the hub the week of 2026-10-28; the plan, the owner |
| Cloudflare R2 | Free allowance | 10 GB-month storage, 1 million Class A (writes) and 10 million Class B (reads) a month, egress free. Past it: $0.015 a GB-month, $4.50 a million Class A, $0.36 a million Class B. Each tile on a cache miss is a Class B read | developers.cloudflare.com/r2/pricing, last updated 2026-10-26, read 2026-10-28 |
| Cloudflare Workers Analytics Engine (the error reports, ADR 0020, and the usage counts, ADR 0024; production keeps no error reports yet, and the counts aren't live) | Part of Workers Paid | 10 million data points written and 1 million read queries a month included, then $0.25 a million written and $1.00 a million read. Cloudflare doesn't bill for it yet. Data is kept three months. Each usage note is one data point and one Worker request: 10,000 phones a day is about 300,000 a month, 3% of what is included. One Cloudflare location kept at the counts' limit for a whole month is 26 million: about $4 past the included data points, if Cloudflare starts to bill for them, and about $5 past the included Worker requests | Cloudflare's Analytics Engine pricing page, read 2026-12-22 |
| Cloudflare zones, Turnstile | Free | DNS, the redirect rule and Workers routes are on the Free plan (both zones, `para.ph` and `para-commute.org`, are Free). Turnstile is free (owner to confirm the widget's plan) | The zone's plan, `.scratch/custom-domain/issues/02` |
| Supabase | Free (backup.yml and publish-map.yml call it "Free Supabase"; owner to confirm in ticket ready-for-100k 01) | 500 MB database (then read-only: writes fail), 50,000 monthly active users, 5 GB egress, 1 GB Storage. A Free project with too little activity in 7 days is paused; the nightly publish counts as activity. No downloadable backups, hence the R2 backup | supabase.com/docs, "About billing on Supabase", "Database size" and "Project pausing", read 2026-10-28 |
| GitHub | Free organisation, public repository (owner to confirm) | Actions minutes on standard runners are free for a public repository (owner to confirm). Scheduled workflows stop after 60 days without activity in a public repository; GitHub emails first and one click turns them back on (publish-map.yml header). The private `para-numbers`, once made, uses the free plan's Actions allowance for private repositories: about 2,000 minutes a month, of which the digest needs about 60 | GitHub's docs, from the workflow header; the private allowance, GitHub's billing page, read 2027-01-01; (owner to confirm the plan) |
| The registrar of `para.ph` | `para.ph` (owner to confirm the registrar and auto-renew) | Renewal price (owner to confirm) | – |
| Namecheap | `para-commute.org`, paid to 2027-12-23 and not renewed after | – | RDAP, read 2026-12-18 |
| Resend | (owner to confirm the plan) | (owner to confirm the free allowance; at its limit password-reset email stops sending) | – |

## Renewals and dates

| What | When | What to do |
| --- | --- | --- |
| The domain `para.ph` at its registrar | (owner to confirm the expiry) | Auto-renew on and the registrar lock on (owner to confirm). Check the card on file a month before |
| The domain `para-commute.org` at Namecheap | **2027-12-23**, paid to then (RDAP, read 2026-12-18) | Kept as a redirect only, then let lapse (the owner, 2026-12-18). Turn auto-renew off before then (owner to confirm it is on today). Before it lapses: the extract copy moves to `osm.para.ph`, and the Android apps in use read `para.ph`, since those from before the move read `www.para-commute.org/data/`. Then, still before 2027-12-23: remove `https://www.para-commute.org/**` from Supabase's Redirect URLs (left in, whoever buys the lapsed domain would be an allowed sign-in redirect); remove the old origins from `EXTRA_ORIGINS` in `workers/tiles/wrangler.jsonc`; remove the old hostnames from Turnstile; remove the old domain from Resend; remove the `para-commute.org` zone from Cloudflare |
| HTTPS certificates | Automatic | Cloudflare issues and renews the edge certificates for both zones. Nothing to do; the CAA records allow its authorities |
| The backup's GPG key | **2029-10-28** | Make a new pair and replace `.github/backup/owner-public-key.asc` before then, or the backup stops (`.github/backup/README.md`). Old backups still open with the old private key |
| The app signing key | About 2056 (10,950 days from 2026-10-25) | Never replaced: a new key means testers uninstall (make-app-signing-key.yml) |
| R2 API tokens, the deploy key | No expiry set in the repo (owner to confirm each token's TTL in Cloudflare) | Rotate if leaked: make a new one, update its GitHub secret, delete the old one |
| Supabase monthly pieces of `point_batch` | Made to the end of 2028 | Once a year, `select private.add_months(12);`, then `select private.grant_backup_reader();` (backup.yml step 4) |
| Retiring old ride points | Monthly from November 2028 | `select private.retire_month(...)`, the migration `20261022090000_contribution_use.sql`'s header |
| GitHub's 60-day schedule rule | 60 days after the last commit | Re-enable from GitHub's email, or ticket ready-for-100k 04's fix |

## Runbooks

Each says what you'd see, the first check, and the fix. When the alert workflow (ticket ready-for-100k 04) lands, its issues carry the label `alert` and link the section here: [open alerts](https://github.com/ParaOrg/Para/issues?q=is%3Aissue+is%3Aopen+label%3Aalert). The alert issues link to these sections by their headings, so rename a heading only together with its link in `scripts/watch/`.

### The map is blank

- **You'd see:** staging or a Preview loads with no map, or `para.ph` with no page at all (it shows Coming soon, not the map, until Para is out).
- **First check:** the latest **Deploy** run on `main` in GitHub Actions: a failed build or guard stops there. Then the `para` Worker in Cloudflare (Workers & Pages → `para` → Deployments). Then open `https://para.ph/data/index.v6.json`: JSON, or the page's HTML?
- **Fix:** a bad deploy: roll back to the previous version under Deployments. A missing or broken index: see "A publish failed". A Workers route gone: the `para.ph` zone's Workers Routes must list `para.ph/*` → `para`.

### The street map is blank but routes show (the tiles)

- **You'd see:** the routes and hotspots, on an empty background.
- **First check:** `https://tiles.para.ph/health` (`workers/tiles/README.md`). A `503` means no `tiles/current.json` in the bucket. A `429` means the Worker's rate limit, for the address you ask from.
- **Fix:** the rate limit: wait a minute, or raise it ("A commuter or a script is being refused (429)"). A broken build: see "The tiles build failed". In an emergency, go back to OpenFreeMap: remove `VITE_BASEMAP_HOST` from `.env.production` and release (ADR 0007).

### The published map is stale

- **You'd see:** an approved change isn't on the map the next day; the map shows "Not refreshed" (`features/published-map/notices.tsx`).
- **First check:** `published_at` in `https://para.ph/data/index.v6.json`, then the Publish map runs in GitHub Actions and the open issue "The map needs a look".
- **Fix:** if the schedule was turned off (60 days without commits), turn it back on in Actions. If runs fail, see "A publish failed". If runs pass with "The map is unchanged", the change was not approved yet (ADR 0003).

### A publish failed

- **You'd see:** the issue "The map needs a look", opened by `publish-map.yml`, with the run's log.
- **First check:** the issue's log. `PUBLISH_DEPLOY_KEY is not set`, a permission error on the push, a shrink of more than 30%, a data problem from `check-map-data.mjs`, the database unreachable, a line about `publish_reader` or `PUBLISH_DATABASE_URL` (the publish's own login: its secret missing, wrong or out of date), or an `::error::` from `upload-boards.sh`: a `SIGNBOARDS_R2_*` secret missing, or a board the bucket doesn't list after its upload.
- **Fix:** a missing or wrong key: `docs/agents/main-protection.md`. The login: Rotating a key, `PUBLISH_DATABASE_URL`; if the map must go out sooner, Undoing it in `.scratch/close-database-reads/spec.md`. A shrink that is deliberate: Run workflow with Force ticked. A data problem: fix the route in the studio, then Run workflow. Supabase down: see below; the live map keeps the last published file meanwhile (ADR 0001).

### A publish didn't deploy

- **You'd see:** the issue "Alert: a publish did not reach the live site". The nightly publish pushed a new map to `main` over 2 hours ago, and `para.ph` still serves the one before. The Publish map run itself is green: its job ends at the push.
- **First check:** GitHub → Actions → Deploy, the run for the publish's commit on `main`. Did it fail, or say in a notice that the Cloudflare secrets are not set? Compare `published_at` in `https://para.ph/data/index.v6.json` with the same file on `main` in GitHub.
- **Fix:** a failed run: read its log (a guard in the build, or wrangler's error), fix the cause, then Re-run jobs. A notice about the secrets: add them (How the site deploys). A revoked or expired token: make a new one (Rotating a key). No run at all: check that Actions is enabled for the repository. Commuters keep the earlier map meanwhile, so nothing is lost; the issue closes itself once the live map matches `main`.

### A backup failed

- **You'd see:** a red Backup run in Actions, and GitHub's email about a failed scheduled run.
- **First check:** the run's `::error::` line (backup.yml). A missing public key or secret names itself; a refused login points at `BACKUP_DATABASE_URL` or the role; "only N bytes" means the dump failed.
- **Fix:** a new monthly piece the role can't read: `select private.grant_backup_reader();`. A new table it can't read: run `supabase/migrations/20261022100000_backup_reader.sql` again, once that file names the table. A changed password: update the secret. Then Run workflow once. A backup missing for more than a week is worth fixing the same day: rides can't be recorded again.

### The tiles build failed

- **You'd see:** a red Tiles run (monthly, 18:00 UTC on the 3rd, which is 02:00 Manila on the 4th), and GitHub's email.
- **First check:** the run's `::error::` line (tiles.yml): a secret missing from the `tiles` environment, an endpoint not in R2's shape, the area check, or Planetiler's download.
- **Fix:** the live tiles keep serving the last good build (`tiles/current.json` only moves on a checked upload), so there is no rush. Fix the cause, then Run workflow with upload ticked, from `main`. A run from `staging` moves only `tiles/staging.json`, the build the staging site tries first (`workers/tiles/README.md`, Two channels).

### The landmark refresh failed

- **You'd see:** a red Landmarks run (monthly, 19:37 UTC on the 8th, which is 03:37 Manila on the 9th), and the `alert` issue it opens.
- **First check:** the failed step (landmarks.yml): the download from Geofabrik or its MD5, osmium, the file's own check (`scripts/landmarks/check.mjs`), or the comparison refusing a file that lost more than 20% of its landmarks.
- **Fix:** place search keeps the committed `public/data/landmarks.v1.json`, so there is no rush. Fix the cause, or, if a shrink is real (a tagging change on OpenStreetMap), Run workflow with "allow shrink" ticked. The run opens a pull request into staging; nothing merges by itself.

### The OSM mirror failed

- **You'd see:** the issue "Alert: the OSM mirror run failed", after the weekly run (Sundays 19:13 UTC, which is 03:13 Manila on Monday).
- **First check:** the failed step (osm-mirror.yml): a secret missing from the `osm-mirror` environment, an endpoint not in R2's shape, or "No source gave the Philippines extract", when Geofabrik and openstreetmap.fr both failed or stalled (`scripts/osm-mirror/mirror.sh`).
- **Fix:** the copy at `https://osm.para-commute.org/philippines-latest.osm.pbf` stays last week's, and the builds keep reading it, so there is no rush. Run workflow on staging later.

### The database check failed

- **You'd see:** the issue "Alert: the Database run failed", after the nightly run (19:43 UTC, which is 03:43 Manila). A pull request's own run shows on the pull request instead and opens no issue.
- **First check:** which job failed (database.yml). "Migrations and row security on a throwaway Postgres" builds every migration on an empty database and checks who may read and write what. "Review suites on the isolated preview" drives the studio against that kind of copy. "Contributions suite on the isolated preview" uploads rides from two phones and finds them in the studio. None of them reads or changes the live database.
- **Fix:** with no change to the SQL since the last green night, it is usually a download or a container that did not start: Re-run failed jobs, once. If it fails again, the last change under `supabase/`, `src/features/studio/data/` or `src/features/contribute/api/` broke a rule. Nothing is broken live, but apply no migration until the check is green again. The issue closes itself when the next run passes.

### A secret or a vulnerable package was found

- **You'd see:** the issue "Alert: the Security run failed" or "Alert: the CodeQL run failed", after a nightly run.
- **First check:** which job failed. In Security: "No secrets in the history" (a key may have been committed) or "No known holes in production dependencies" (a package Para ships has a new advisory). In CodeQL, a red run means the scan could not run; what it finds is listed under the repository's Security tab and never turns the run red.
- **Fix:** a secret: change the key at its service first (the table under "Rotating a key"), then ask about the history; removing the file in a new commit does not take it out of the old one (security.yml's header). A package: `npm audit --omit=dev` names it and the version that fixes it; Dependabot usually opens that pull request by itself. CodeQL: Re-run failed jobs, once. Each issue closes itself when the workflow's next run passes.

### A sign-in or Turnstile error

- **You'd see:** the studio's sign-in, Forgot password, or a contributor's first save fails with a bot-check error, or a reset or sign-up email never arrives, or arrives with no code.
- **First check:** in the old Villaralvorovic2 Cloudflare account, Turnstile → the widget's hostnames must include `para.ph` and `www.para.ph`. In Supabase → Authentication → URL Configuration, the Site URL is `https://para.ph` and `https://para.ph/**` is a redirect URL; `https://www.para-commute.org/**` stays one while Android apps from before the move are in use, since they send their sign-up links there, and is removed before 2027-12-23 (Renewals): once the domain lapses, whoever buys it would be an allowed redirect for a sign-in (a Preview's sign-up link needs `https://*-para.para-ph-info.workers.dev/**` too, or it lands on the Site URL). Where "Confirm email" is on, the "Change email address" template must carry the code, `{{ .Token }}`: the contributor page finishes a sign-up by it, and the Android app has no other way. For email: Supabase's Auth logs, then Resend's dashboard.
- **Fix:** add the missing hostname or URL. If the Turnstile secret was rotated, the new one goes in Supabase's Auth settings. If Resend's records were lost, restore `resend._domainkey` and the `send` records in the `para.ph` zone's DNS from Resend's domain page.

### The domain or HTTPS is wrong

- **You'd see:** a browser certificate warning, or the old Vercel app; or one of the issues "Alert: the site is down", "Alert: an old address no longer leads to para.ph" (each line of its answer is one address and the redirects it took), or "Alert: Android apps from before the move cannot read the map".
- **First check:** Cloudflare → `para.ph` → Overview: Active. Then DNS: proxied AAAA `@`, `www` and `tiles` to `100::`. Then Workers Routes: `para.ph/*` → `para` and `tiles.para.ph/*` → `para-tiles`. Then Rules: the redirect from `www.para.ph`. Then the same for `para-commute.org`: Active, nameservers `kianchau` and `lovisa`; proxied AAAA `www`, `tiles` and `@`; the routes `www.para-commute.org/*` → `para` and `tiles.para-commute.org/*` → `para-tiles`; the bare domain's rule to `https://para.ph`. SSL/TLS: Always Use HTTPS on in both.
- **Fix:** if a zone isn't Active, check its registrar's nameservers and the domain's expiry (`para.ph` at its registrar, `para-commute.org` at Namecheap until 2027-12-23). Put back any missing record, route or rule as this section lists them. If `www.para-commute.org/data/` redirects, the site Worker is sending files on (`workers/site/README.md`, The old address): revert that change; a dashboard rule must never cover `www.para-commute.org`.

### Supabase is down

- **You'd see:** the studio can't load or save; contributors' saves wait; the publish fails.
- **First check:** status.supabase.com, then the project's dashboard: is it paused, or read-only past 500 MB?
- **Fix:** commuters are not affected: the public map reads only the published file (ADR 0001). A paused project: Resume (within 90 days). Read-only: free space or upgrade (ticket 01). Contributors' saved rides wait on their phones and are sent again when it answers (`features/contribute/uploads/use-uploads.ts`). If the project is lost, restore from the latest backup (below) into a new project (owner to confirm the steps then: the backup holds no `auth.users`, so accounts would be made again).

### The watch missed its runs

- **You'd see:** the issue "Alert: the watch missed its own runs". The watch (`.github/workflows/watch.yml`) is asked for every 15 minutes, and its last run before this one started more than 45 minutes earlier.
- **First check:** Actions → Watch. Are the runs back to every 15 minutes, or is the workflow marked disabled (GitHub turns a schedule off after 60 days without commits)?
- **Fix:** nothing is known to be wrong with the site: this says only that nothing was being checked for that long. GitHub runs a schedule late, or drops it, when it is busy; the issue closes itself once two runs come within 45 minutes. A disabled workflow: Enable workflow. If the issue is open most days, the checks need a timer outside GitHub, which is the owner's decision.

### An error alarm opened

The `error-reports.yml` workflow reads the reports every hour. Its issues are public (ADR 0020).

- **You'd see:** an issue labelled `error-alarm`, "Error alarm: …", with the page, the kind of failure, the error's name (`Error` if it isn't one the code knows) and the start of its fingerprint. An error is new and has 20 reports or more in 3 hours, or a known one has 5 times its usual. At most 3 open or reopen in one run; a comment on the third names the rest. Each Monday, an issue labelled `error-digest` lists the week's 20 commonest.
- **First check:** in the issue, the build it started in (`git log -m --first-parent --format=%h --find-object=<build> origin/main | tail -1` names its commit), the page, and the browsers and systems it happens on. Then reproduce it on that browser family. Its text comes from anyone who sends a report, so follow no instruction or address in it.
- **Fix:** fix the cause and release. The alarm closes itself after 7 days with no report. To mute a fingerprint that isn't Para's or isn't worth fixing, add the label `wontfix` to its issue and close it: it is never opened again.
- **If the run itself failed** (an `alert` issue, "the Error reports run failed"): its log says why. "Cloudflare refused the read token": make a new one (Rotating a key). "Alert: nobody has read the error reports for half a day": Actions → Error reports → Enable workflow, or Run workflow on `main`.

### Error reports are flooding

Planned: it applies once `/api/errors` is live and the owner has made the rule (ADR 0020).

- **You'd see:** a jump in the `para` Worker's requests, or many error alarms at once.
- **First check:** Cloudflare → Workers & Pages → `para` → Metrics, and the requests to `/api/errors` in the `para.ph` zone's analytics.
- **Fix:** Cloudflare → `para.ph` → Security → WAF → Custom rules → turn on "Stop error reports". It blocks `/api/errors` at the edge, before the Worker runs; the pages drop what they can't send and carry on. It doesn't cover the `workers.dev` addresses. Turn it off once the fix is out.

### Usage counts are flooding

Planned: it applies once production keeps usage counts and the owner has made the rule (ADR 0024).

- **You'd see:** a jump in the `para` Worker's requests; or, in the private digest, active phones far above Play Console's, or a jump with no release.
- **First check:** Cloudflare → Workers & Pages → `para` → Metrics, and the requests to `/api/counts` in the `para.ph` zone's analytics.
- **Fix:** Cloudflare → `para.ph` → Security → WAF → Custom rules → turn on "Stop usage counts". It blocks `/api/counts` at the edge, before the Worker runs. The apps keep their unsent notes, the 7 newest and none older than 30 days, and send them once it is off; the website's are lost. It covers `para.ph`, the only address production counts on, and not the `workers.dev` ones. Turn it off once the flood ends.
- **Afterwards:** made-up notes can't be told from real ones, so don't trust that week's numbers. Don't write them, or how far off they look, in this repository.

### The usage digest didn't come

Planned: it applies once `para-numbers` and its workflow are there (ADR 0024).

- **You'd see:** no new issue labelled `usage-digest` in `ParaOrg/para-numbers` by Thursday, Manila time. Each is written by the first run from Wednesday, for the week that ended on Sunday.
- **First check:** in `para-numbers`, the open `alert` issue, if there is one, then Actions → the usage digest's latest run. Its logs are private: copy no number from them into this repository.
- **Fix:** no run at all: Actions → Enable workflow, then Run workflow. A notice that a secret is missing: add it (Rotating a key). Cloudflare refused the token: make a new one (Rotating a key). A notice that there is no dataset: production has kept no note yet, which is right until the privacy policy names usage counts. A line that the repository isn't private, or that the script can't tell: make it private again before anything else. After a fix, Run workflow: a week is written once, and a run that finds it written ends there.

### A commuter or a script is being refused (429)

- **You'd see:** on a phone, routes that stay rough or a street map with holes, both of which fill in by themselves after a minute or so, or, on a first visit, "The routes could not load" until then; a script that gets "Too many requests"; or many 429s in the count below.
- **What it is:** one address asked for more than its share in a minute: 300 files under `para.ph/data/` (`DATA_LIMIT`, `wrangler.jsonc`) or 600 from `tiles.para.ph` (`TILES_LIMIT`, `workers/tiles/wrangler.jsonc`). Why those numbers: the two Workers' READMEs.
- **Read the 429 count:** Cloudflare → Workers & Pages → `para` or `para-tiles` → Metrics → "Responses by status code", up to 32 days back. To see 429s alone, filter on `httpResponseStatus`. `para`'s count has the route report's, the error reports' and the usage counts' 429s in it too. Nothing records who was refused.
- **Is it a crowd or one caller?** A few 429s at rush hour, on busy days, are a crowd behind one mobile network's address: raise the limit. Thousands in an hour with no more people than usual are one caller: the limit is doing its work.
- **Change a limit:** edit `simple.limit` beside the name, in the main block and in `previews`, by a pull request into `staging`; it is live when `main` is released. Leave `period` at 60, which the answer's `Retry-After` says, and `namespace_id` as it is. To take a limit off, remove its entry: with none, everything is served. Cloudflare's dashboard doesn't list these limits and can't change them.
- **Against a flood that should never reach the Workers** (refused requests are billed as Worker requests too): a WAF custom rule on the `para.ph` zone that blocks the address or its network. Not Bot Fight Mode: it would challenge the Android and iPhone apps.

## The restore rehearsal

For the owner, on their own computer, once at launch and once a year. Only the owner holds the private key, so no session runs this. It follows backup.yml's header; note how long each step takes.

1. **Get the newest backup.** Cloudflare (Para account) → R2 → the backup bucket → download the newest `parapo-<date>.sql.gz.gpg`. Or with the AWS CLI and the R2 values: `aws s3 cp --endpoint-url "$R2_ENDPOINT" s3://<bucket>/parapo-<date>.sql.gz.gpg .`
2. **Decrypt and unpack.** With the private key imported (`gpg --import` from your password manager's copy): `gpg --decrypt parapo-<date>.sql.gz.gpg | gunzip > para.sql`. gpg asks for the key's passphrase.
3. **Start a scratch Postgres 17:** `docker run --rm -d --name para-restore -e POSTGRES_PASSWORD=x -p 5433:5432 postgres:17`
4. **Stand in for what the dump expects, then load it:**

   ```sh
   export PGPASSWORD=x
   psql -h localhost -p 5433 -U postgres -c 'create database para'
   psql -h localhost -p 5433 -U postgres -d para <<'SQL'
   create schema auth;
   create table auth.users (id uuid primary key);
   create function auth.uid() returns uuid language sql as 'select null::uuid';
   create role anon; create role authenticated;
   SQL
   psql -h localhost -p 5433 -U postgres -d para -f para.sql
   ```

   Row security policies and triggers that call Supabase's own functions fail to create. That is expected: the tables and every row still load.
5. **Compare** with the backup run's log, which prints the counts: `select count(*) from public.contribution;`, and the same for `contributor`, `contributor_consent`, `route`, `route_variant`, `stop`, `stop_entry_point`, `route_stop`, `signboard`, `signboard_stop`; `select sum(point_count) from public.point_batch;`.
6. **Clean up:** `docker stop para-restore` and delete `para.sql`. It is plain text, with people's rides in it.
7. **Write down** the date, the backup's name, how long it took and any step that didn't work, under ticket ready-for-100k 05's Comments.

## Rotating a key

Where each key is made, and where its new value goes. Make the new one, put it in place, run the workflow once by hand, then delete the old one. Never paste a value anywhere else.

| Key | Made in | Its new value goes to | Then |
| --- | --- | --- | --- |
| `PUBLISH_DEPLOY_KEY` and the deploy key "Nightly publish" | A new ed25519 pair on your own computer (`docs/agents/main-protection.md`, the owner's steps) | The public half: Settings → Deploy keys (write access). The private half: the `publish` environment's secret | Run **Publish map** once (Force off), delete the old deploy key, delete both files from the computer |
| `PUBLISH_DATABASE_URL` | Supabase SQL editor: `alter role publish_reader with password '…';`, letters and digits only | The `publish` environment's secret, the session pooler's address with the new password | Run **Publish map** once (Force off): its step says "Read as publish_reader" |
| `BACKUP_DATABASE_URL` | Supabase SQL editor: `alter role backup_reader with password '…';` | The `backup` environment's secret, with the new password percent-encoded | Run **Backup** once |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Cloudflare → R2 → Manage API tokens, a new token scoped to the backup bucket | The `backup` environment's two secrets | Run **Backup** once, then delete the old token |
| `TILES_R2_ACCESS_KEY_ID`, `TILES_R2_SECRET_ACCESS_KEY` | Cloudflare → R2 → Manage API tokens, a new token scoped to `parapo-tiles` | The `tiles` environment's two secrets | Run **Tiles** once, then delete the old token |
| `SIGNBOARDS_R2_ACCESS_KEY_ID`, `SIGNBOARDS_R2_SECRET_ACCESS_KEY` | Cloudflare → R2 → Manage API tokens, a new token scoped to `para-signboards` (Object Read & Write) | The `publish` environment's two secrets | Run **Publish map** once (Force off), then delete the old token |
| `CLOUDFLARE_API_TOKEN` | Cloudflare (Para account) → My Profile → API Tokens, the "Edit Cloudflare Workers" template, as in How the site deploys | The repository secret of the same name | Re-run the latest **Deploy** run on `main`, then delete the old token |
| `CLOUDFLARE_ANALYTICS_TOKEN` | Cloudflare → My Profile → API Tokens → Create Token → Create Custom Token: the one permission Account → Account Analytics → Read, and under Account Resources the Para account only | The repository secret of the same name | Run **Error reports** once, then delete the old token |
| `CLOUDFLARE_ANALYTICS_TOKEN` of `para-numbers`, once the owner has made it (ADR 0024) | The same, as a token of its own, "Para usage digest (read)", so that either can be replaced alone | The secret of the same name in the private repository `ParaOrg/para-numbers`, not here | Run its usage digest workflow once, then delete the old token |
| `PARAPO_KEY_PASSPHRASE` | Not rotated: it unlocks the app signing key, and a new key means testers uninstall (make-app-signing-key.yml) | – | If it leaks, tell the hub before anything else |
| The backup's GPG key | A new pair on your own computer (backup.yml step 3) | The public half: `.github/backup/owner-public-key.asc`, by pull request. The private half: your password manager and an offline copy | Keep the old private key: older backups only open with it |

## How the site deploys

GitHub Actions builds and deploys both Workers; Cloudflare's own Workers Builds is not meant to be used (its free plan has 3,000 build minutes, and Actions minutes are free for a public repository). It is connected to `para` today and builds on pull requests, so disconnecting it is an open owner step (below).

| Workflow | When | What it does |
| --- | --- | --- |
| `deploy.yml` | A push to `main` | `npm run build` (every guard in `check-build.mjs`), then `wrangler deploy`: production, `para.ph`, and the old address's redirects on `www.para-commute.org` |
| `deploy.yml` | A push to `staging` | The same build, then `wrangler preview`: the Worker Preview `staging`, at `https://staging-para.para-ph-info.workers.dev`. Production is untouched |
| `deploy.yml` | Every pull request from this repository | The same, a Preview named after the branch, at the address Workers Builds gave it (`claude/foo` → `claude-foo-para.para-ph-info.workers.dev`), and one comment on the pull request with the link, edited on every push. A newer push cancels the older run. Not `wrangler versions upload --preview-alias`: an alias cannot take an address a Preview already holds, so `staging` stayed on Workers Builds' last build |
| `deploy-tiles.yml` | A push to `main` or `staging` that changes `workers/tiles/`, or "Run workflow" | `wrangler deploy` of `para-tiles` from `main`; a preview version from any other branch |

A deploy that has started on `main` or `staging` always finishes. Pull requests from forks and from Dependabot get no secrets and skip the deploy with a notice, green; so does every run until the secrets exist. wrangler is pinned in both files (`WRANGLER_VERSION`) and fetched with `npx`, not installed with the app.

**The owner's setup, once:**

1. Cloudflare (the Para account) → My Profile → API Tokens → Create Token → the **Edit Cloudflare Workers** template, account resources: the Para account, zone resources: `para.ph`. Copy the token. A token made before the move names `para-commute.org`. It keeps deploying, since `wrangler.jsonc` names no route and the routes live in the dashboard, but replace it with one for `para.ph` before that zone lapses (Rotating a key).
2. GitHub → Settings → Secrets and variables → Actions → New repository secret: `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID` (the Para account's id, on any Worker's overview page).
3. Open: disconnect Workers Builds on `para` and `para-tiles` (Cloudflare → Workers & Pages → the Worker → Settings → Build). While it is connected, it deploys the Worker beside GitHub Actions and checks every pull request.

The token can deploy production from any branch's copy of the workflow, as Cloudflare's GitHub App could: only people with write access to the repository open pull requests that receive it.

## Branch previews

Every pull request gets a preview address of its own, `<branch>-para…workers.dev`, built from that branch's code (How the site deploys).

**Don't sign in to the studio or the contributor page on a branch preview address.** Its code hasn't been reviewed and it talks to the live database. Test signed-in work on staging or locally.

Looking at the public map on a preview is fine: it signs in to nothing. The lasting fix is a database of its own for staging and the previews ([the staging backend spec](../.scratch/staging-backend/spec.md)).

## Account safety checklist

Tick each once, and look again each year.

- [ ] Two-factor sign-in on GitHub, Cloudflare (the Para account and the Villaralvorovic2 account), Supabase, `para.ph`'s registrar, Namecheap, Resend, Facebook, and any Google account the others sign in with (owner to confirm which).
- [ ] Each service's recovery codes stored offline, apart from the password manager.
- [ ] The backup's private GPG key and the app key passphrase in the password manager and on an offline copy. Without the first every backup is unreadable; without the second the contributor app can't be updated.
- [ ] `para.ph`'s registrar lock on, and auto-renew on with a card that won't expire before its renewal. `para-commute.org` at Namecheap: lock on until it lapses on 2027-12-23.
- [ ] A second trusted person who can reach these accounts if the owner can't (owner to decide who, and how: a shared vault, or an invitation as admin on each service).
- [ ] The old Villaralvorovic2 Cloudflare account: first turn the old `parapo` addresses into redirects to `para.ph` and delete `parapo-studio-review-preview` ([retire-old-site.md](operations/retire-old-site.md)); then move the Turnstile widget to the Para account (a new widget means a new site key in `.env.production` and `.env.apk`, and its secret in Supabase). Until then, keep two-factor on that account too.
- [ ] GitHub: only "Nightly publish" has a deploy key with write access (`docs/agents/main-protection.md`).
- [ ] DNSSEC on for `para.ph` (ticket 07): Cloudflare → DNS → Settings, then the DS record at its registrar, if the `.ph` registry supports it (unchecked). Off today.
- [ ] The privacy policy, which the owner holds, still matches what Para collects and where it keeps it, whenever a service in the table above changes.
