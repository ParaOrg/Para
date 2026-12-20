# Moving Para to para.ph

Status: ready-for-agent (two owner questions remain, at the end)
Type: plan
Who: the owner (dashboard steps) and Opus sessions (the pull requests)

**Decided 2026-12-18:** the owner chose D1 to D8. D1–D3 and D6–D8 are as recommended. D4 changed: there is no window and no notice. The old `/contribute/` redirects to para.ph in the switch release. D5 changed: the old domain is a redirect only until it expires on 2027-12-23, then it lapses.

## In five lines

1. Para moves from `www.para-commute.org` to **`para.ph`**, and its tiles from `tiles.para-commute.org` to **`tiles.para.ph`**. Both stay on the same Cloudflare account and the same two Workers. Only the addresses change.
2. We set para.ph up beside the old address first, with no one noticing. Then one release makes para.ph the address. Then the old address sends people on with a redirect that keeps the path.
3. Do it **before the public launch**. The map shows Coming soon and is hidden from search engines, so there are no installed map apps, rankings or bookmarks to lose. It will never be cheaper.
4. People who use the contributor page in a browser will be signed out, because a browser keeps sign-ins for one address only. The old `/contribute/` redirects to para.ph at once (D4), so rides they haven't sent by then are lost. The Android app is not affected: it keeps its own storage.
5. **Keep para-commute.org as a redirect only, until it expires on 2027-12-23, then let it lapse** (D5). It is paid to then, as RDAP shows. The Android apps people already have read the map from that address, and so do the posters' QR codes, so before it lapses those apps must have moved to an app that reads para.ph. Once it lapses, someone else could buy it and serve any phone still reading it a fake map.

## Decisions (decided 2026-12-18)

| # | Question | Decision |
| --- | --- | --- |
| D1 | Is the site at `para.ph` or at `www.para.ph`? | **`para.ph`.** It is shorter, it is what people will type and what a signboard can print, and Cloudflare serves a bare domain as well as a `www` one. `www.para.ph` sends people to `para.ph` and keeps the path. |
| D2 | Do the tiles move to `tiles.para.ph`? | **Yes.** Otherwise the new site depends on the old domain for good. We set it up first, switch at the same release, and keep the old tiles address working for 3 months. |
| D3 | When? | **Now, before launch.** The steps take about a week of calendar time. Most of that is waiting for releases. |
| D4 | Contributors who use the page in a browser at the old address: give them a window, or move them at once? | **Move them at once** (the owner's choice; the recommendation was a 30-day window). No window and no "moved" notice. In the switch release the old `/contribute/` answers a redirect to `https://para.ph/contribute/`, like every other page. `/contribute/sw.js` there is not redirected: it becomes a retiring worker that removes the old offline copy. **The cost:** browser contributors are signed out; those with only an anonymous account start a new, empty history on para.ph; rides still unsent in a browser at the old address are lost unless they are sent before the switch. The Android app is not affected. |
| D5 | How long do we keep para-commute.org? | **Redirect only until it expires on 2027-12-23, then let it lapse (owner, 2026-12-18).** It is paid to then (RDAP). Until then its redirects and `/data/` keep old apps, posters and links working. A lapsed domain could be bought and misused, so the Android apps in use must read para.ph before then, and `osm.` must have moved (D8). |
| D6 | Does the email sender (Resend) move to para.ph? | **Yes, at the switch,** so the codes people get come from the address they use. Until then the old sender keeps working. |
| D7 | Does the studio keep its path, `para.ph/studio/`? | **Yes, for now.** A host of its own (`studio.para.ph`, the idea in `.scratch/studio-private/`) is a separate change. |
| D8 | Does `osm.para-commute.org` (the map extract copy our GitHub builds read) move? | **Not now.** Only our own builds read it, and it works as long as the old domain is kept. It can move to `osm.para.ph` later as a small change of its own. |

## What I checked, and what I did not

Checked in the repo (origin/staging, 2026-12-18): every place that names `para-commute.org` (the inventory below), how the site Worker decides Coming soon and where the studio is served, the tiles Worker's allowed sites, the content policy and the build check that reads it, the Android app's settings and how it reads the map, and the sign-up's email link.

Facts I took from `docs/operations.md`, not from the live dashboards:

- `www` and `tiles` reach their Workers through **Workers Routes** on the zone, each with a proxied AAAA record to `100::`. The Worker's own custom-domain picker could not see the zone when it was set up (`.scratch/custom-domain/issues/05`). You may have changed this since. Your note says "custom domain", so please check which it is.
- The bare `para-commute.org` uses a redirect rule to `www`, 301.
- Resend sends email from `para-commute.org`. Its records are in that zone.
- The Turnstile widget is in the old Villaralvorovic2 Cloudflare account.

One fact that disagrees with `docs/operations.md`: **Cloudflare Workers Builds is connected again.** It deployed `para` on 2026-12-18 at 11:15, while `operations.md` says it was switched off on both Workers on 2026-11-27. The owner has been asked to disconnect it (Workers & Pages → the Worker → Settings → Build). Until then a push can deploy outside GitHub Actions, so a release step here may reach production other than the way this plan expects.

**Not checked** (marked *unchecked* where they come up):

- Exact button and field names in today's Cloudflare, Supabase and Google dashboards.
- Whether a Turnstile hostname also covers its subdomains.
- How Cloudflare Access matches a path (`studio` covering `/studio/` and everything under it).
- Whether the `.ph` registry supports DNSSEC.
- What a Free plan allows for redirect and rate-limit rules today.

## Where the old address is named

`git grep -i para-commute` on origin/staging finds about 100 files. They fall into these groups. Nothing in `android/` names it: the Android app's only link to the site is one line in the web code it carries (`public-site.ts`).

**1. Code that must change for the move**

| File | What it does with the address |
| --- | --- |
| `src/features/contribute/common/public-site.ts` | The Android app reads the published map (`/data/`) from here, and sends sign-up email links here |
| `src/features/contribute/history/draw-ride-summary.ts` | Prints `para-commute.org` on the ride picture a contributor shares |
| `.env.production` | `VITE_BASEMAP_HOST`, the tiles address the site is built with |
| `public/_headers` | The three pages' content policies allow `tiles.para-commute.org` (see "The content policy" below) |
| `workers/site/src/coming-soon.ts` | `STUDIO_HOST`: the one production address that serves the studio, behind Access |
| `workers/site/src/signboards.ts` | `PRODUCTION_ORIGIN`: where a Preview fetches a signboard it doesn't have |
| `workers/tiles/wrangler.jsonc` | `EXTRA_ORIGINS`: the sites allowed to read the tiles |
| `public/data/signboards/LICENSE.md` | The credit link people must give |
| `scripts/watch/checks.mjs`, `scripts/watch/watch.mjs` | The 15-minute watch: site, bare domain, tiles, and the hints in its alerts |
| `scripts/checks/storybook-play.mjs` | Recognises our own tiles host in Storybook's tests |
| `scripts/research/load-test.mjs` | The default tiles address |
| `src/features/published-map/whats-new-row.stories.tsx`, `src/features/routes/map/map-data-source-sheet.stories.tsx` | Example credits |

**2. Tests that name it.** Unit tests: `basemap-failover`, `basemap-host-drawing`, `data-source-credits`, `live-data-preview`, `map-attribution`, `map-fonts`, `map-hosts`, `old-para-route-start`, `osm-route-start`, `report-database-tls`, `search-file`, `site-coming-soon`, `site-retiring-worker`, `site-signboards`, `site-worker`, `tiles-worker-channel`, `tiles-worker-style` and `watch-checks`. Browser tests: `tests/e2e/retire-pwa-test.mjs` and `handover-test.mjs` (a comment), plus `tests/e2e/README.md`. Most of them use the address only as an example. Each changes in the pull request that changes the code it tests, never in a separate sweep.

**3. Workflows (`.github/`, so each merges alone).** `deploy.yml` and `deploy-tiles.yml` mention the address in a comment and in the run's summary line. `watch.yml` mentions it in comments and in a form field's description. `landmarks.yml` and `osm-mirror.yml` mention `osm.` only (D8).

**4. Docs.** `docs/operations.md` (21 places, and the zone, the registrar and the renewal dates), `workers/site/README.md`, `workers/tiles/README.md`, `CONTEXT.md` (the tiles server), `README.md` (the map's link), and `docs/adr/0007` (gets a one-line amendment, since ADRs are records). `docs/operations/retire-old-site.md` and ADR 0011 (paused) are history and stay as they are.

**5. Stays as it is.**

- `osm.para-commute.org` in `scripts/osm-mirror/`, `scripts/areas/build.sh`, `scripts/landmarks/build.sh`, `scripts/watch/failed-run.mjs` and `tests/unit/osm-mirror-test.mjs` (D8).
- `src/features/published-map/old-app.ts`: it describes the old "Para PH" app at that address, which is still true.
- `.scratch/releases/*`, finished plans, and `.scratch/ci-speed/` outputs, which are history.

**6. Open plans that name it.** Update each of these when it is picked up, not now:

- `.scratch/google-sign-in/README.md`. It already lists the para.ph addresses. Only `https://para.ph/contribute/` is needed there, since `www.para.ph` never serves a page.
- `.scratch/studio-private/README.md` (`studio.` becomes `studio.para.ph`).
- `.scratch/extract-mirror/plan.md` (`extract.` becomes `extract.para.ph`).
- `.scratch/commuter-app/` and `.scratch/commuter-accounts/issues/01` (the app reads `para.ph/data/`).
- `.scratch/ready-for-100k/issues/03`, `04` and `07` (load test, alerts, launch settings).
- `.scratch/e2e-stand-ins/issues/03` and `.scratch/establishments/e3c-plan.md`.

## The parts that need care

**Sign-ins and saved data belong to one address.** A browser keeps sign-ins, settings and saved rides for each address on its own, so `para.ph` starts empty.

- **Studio editors** sign in again on para.ph. A drawing they haven't saved yet is kept only in the browser at the old address (`studio/drawing/draft.ts`), so editors should save their work before the switch.
- **Contributors with an email account** sign in again on para.ph. Their rides are already in the database, so nothing is lost.
- **Contributors without an account** (the phone's anonymous account) can't sign back in to it. Their sent rides stay in the database. On para.ph, though, they start with a new account and an empty history.
  - Making an account before the switch keeps the history: it turns the anonymous account into a permanent one with the same id (`contribute/api/sign-up.ts`). With no notice (D4), nothing on the page tells them so.
- **Unsent rides** wait in the old address's own storage. Only the old page can send them, and from the switch release on, the old `/contribute/` redirects to para.ph (D4). So rides still unsent in a browser at the old address are lost unless they are sent before the switch.
- **Offline copies.** The contributor page keeps an offline copy of itself (`/contribute/sw.js`). If we redirected that file, the browser would stop updating the copy and keep showing the old page, even without a connection. So `/sw.js` and `/contribute/sw.js` at the old address are never redirected. In the switch release, `/contribute/sw.js` there becomes a "retiring" worker that removes the offline copy, the way `/sw.js` already retires the old map app (`workers/site/src/retiring-worker.ts`). Its open windows then reload, reach the network and are redirected to para.ph.
- **The installed map app.** A new address means a fresh install and fresh caches. Today nobody has one from production (Coming soon, and the old one is already retired), so there is nothing to move. The app's manifest uses relative paths (`id`, `start_url` and `scope` are `/`), so nothing in it names a host.

**The Android app.**

- Its sign-in, saved rides and settings live inside the app, not at any web address. They are not touched.
- It reads the map from the address in `public-site.ts`. Apps already installed keep reading `www.para-commute.org/data/`. The old address keeps serving those files directly, with no redirect, for as long as it is kept.
  - Even if it did redirect, the app follows redirects: it already reads `latest.json` through GitHub's redirect.
- The sign-up email link from an older app points at the old `/contribute/`. It still lands, and its code still finishes the account inside the app.
- A new app release after the switch reads `para.ph`.
- Turnstile in the app checks `https://localhost`, the app's own address, so it doesn't change.
- **App Links** (later, for Google sign-in option B in the app): build them on `para.ph` from the start (`para.ph/.well-known/assetlinks.json`), never on the old domain. The app id `ph.para.contributor` already matches.

**The content policy and its build check.**

- `scripts/checks/build/content-policy.mjs` fails the build if a map page's `connect-src` in `public/_headers` doesn't name the tiles host in `.env.production`.
- So the first pull request adds `https://tiles.para.ph` beside the old host in all three policies. The switch then only changes `.env.production`.
- The old host comes out of the policies when the old tiles address is retired.

**Redirects.**

- **Simple redirects are dashboard rules** (Single Redirect Rules, available on Free, *unchecked*), path and query kept:
  - `www.para.ph` → `para.ph`.
  - bare `para-commute.org` → `para.ph`, edited from today's rule, so there is no second hop through `www`.
- **`www.para-commute.org` is redirected by the site Worker** (code), because it needs three different answers:
  - pages get a redirect to `para.ph`, same path and query;
  - files (`/assets/`, `/data/`, icons) keep being served, for old Android apps and for any old page still open;
  - `/sw.js` and `/contribute/sw.js` are never redirected: both answer a retiring worker.

  A dashboard rule can't do that safely. It would also redirect the page's own scripts to another address, where the browser refuses to load them.
- **302 first, 301 after a week.** A browser remembers a 301 for good, so a mistake in the first days couldn't be undone. Once the checks pass, the redirect becomes 301 (permanent).

**SEO.** The site is Coming soon and sends `noindex`, so search engines hold almost nothing to move. Redirects that keep the path, and adding para.ph to Google Search Console, are enough. No canonical tags now. Revisit them at launch, when the map is shown.

**Error reports and Google sign-in.**

- The error-report plan (`.scratch/ready-for-100k/issues/08`) is still a decision. Option B, our own reports, would be a path on the site Worker, like `/api/report`, so it moves with the site and needs no address of its own. Option A, Sentry, would list `para.ph` as its allowed site. Either is simpler to build after the move.
- Google sign-in (`.scratch/google-sign-in/README.md`): add `para.ph` to Google's authorised domains and change the branding's home page to `https://para.ph` (step O13); `https://para.ph/**` in Supabase (O5) already covers `https://para.ph/contribute/`. Optional while `VITE_GOOGLE_SIGN_IN` is off, required before it goes on.

## The order (each step leaves everything working)

### Phase 0: now

- **O1.** Namecheap: check that `para-commute.org` is paid to 2027-12-23, as RDAP shows. Leave the registrar lock on. Turn auto-renew off before then, so it lapses as D5 decides.
- **O2.** Write down para.ph's registrar, expiry date, auto-renew and lock status, and tell the session doing PR 6. It goes in `docs/operations.md`.
- **O3.** Answer D1 to D8. Done 2026-12-18.

### Phase 1: para.ph exists, nobody is sent there

Owner steps, in this order. Each adds something and changes nothing that exists.

- **O4. Turnstile** (the old Villaralvorovic2 account → Turnstile → the widget → Hostname management): add `para.ph`. Add `www.para.ph` too, which costs nothing, in case hostnames don't cover subdomains (*unchecked*). Keep the old ones.
- **O5. Supabase** → Authentication → URL Configuration → Redirect URLs: add `https://para.ph/**`. Keep every existing entry, `https://*-para.para-ph-info.workers.dev/**` included. Leave the **Site URL** as it is for now.
- **O6. Cloudflare Access** (Zero Trust → Access → Applications → `www` → Configure): add a destination with domain `para.ph` and path `studio`. Keep the two existing ones: `www.para-commute.org/studio` and `para.para-ph-info.workers.dev` (the whole host). *Field names unchecked.* Once O8 is done, check from outside that each of these on `https://para.ph` answers 302 to the Access login, the same variants checked on the old address (`.scratch/studio-private/README.md`): `/studio/`, `/studio`, `/STUDIO/`, `/%73tudio/`, `/studio/index.html`, `curl --path-as-is https://para.ph/x/../studio/`, and `/studio/` on ports 8443, 2053 and 2083 (`https://para.ph:8443/studio/` and so on).
- **O7. Tiles on para.ph** (Cloudflare → `para.ph`):
  - DNS: add an AAAA record named `tiles`, content `100::`, Proxied.
  - Workers Routes: `tiles.para.ph/*` → `para-tiles`.

  This is the method already proven with our deploys (see "What I checked" if yours is a custom domain).
- **O8. The site on para.ph:**
  - DNS: AAAA `@` `100::`, Proxied.
  - Workers Routes: `para.ph/*` → `para`.

  para.ph then shows **Coming soon**, because the Worker shows it on every address that isn't a Preview. The studio there shows Coming soon too until PR 2.
- **O9. `www.para.ph`:**
  - DNS: AAAA `www` `100::`, Proxied.
  - Rules → Redirect Rules: "Redirect from WWW to root" (or a wildcard rule from `https://www.para.ph/*` to `https://para.ph/${1}`), status **302** for now, "Preserve query string" on.
- **O10. HTTPS:** SSL/TLS → Edge Certificates → **Always Use HTTPS** on.
- **O11. Tiles rate limit:** Security → WAF → Rate limiting rules. Make one rule for `tiles.para.ph` like the one on `para-commute.org`, if that one exists (it was still to do in `custom-domain/issues/05`). Free allows one rule per zone (*unchecked*).
- **O12. Resend** (required, D6): add the domain `para.ph`, and put the records it shows into the `para.ph` zone. Wait until Resend shows it **Verified**; the sender moves to it at the switch (O16).
- **O13. Google Cloud Console** (the Para project → Google Auth Platform → Branding): add `para.ph` under Authorised domains and set the home page to `https://para.ph` (`.scratch/google-sign-in/README.md`, step 1.1). Optional while the `VITE_GOOGLE_SIGN_IN` flag is off; it must be done before the flag goes on. *Field names unchecked.*
- **O14. Optional, any time:**
  - DNSSEC: DNS → Settings, then the DS record at para.ph's registrar, if the registry supports it (*unchecked*).
  - Google Search Console: add a Domain property for `para.ph`, checked by a DNS TXT record.

Code, which sessions do:

- **PR 1. "Allow para.ph beside para-commute.org"**
  - Files: `workers/tiles/wrangler.jsonc` (`EXTRA_ORIGINS` gains `https://para.ph`), `tests/unit/tiles-worker-style-test.mjs`, `workers/tiles/README.md`, `public/_headers` (the three `connect-src` lists gain `https://tiles.para.ph`).
  - It harms nothing, and can merge before O4–O11. Built as #1571.
  - The tiles Worker reaches production only on a release to `main` (`deploy-tiles.yml`). **It must be released before the Phase 1 checks:** until then the tiles server answers 403 to `Origin: https://para.ph`. It is queued for the 2026-12-18 release.
- **PR 2. "The studio on para.ph"** (only after O6 is confirmed)
  - Files: `workers/site/src/coming-soon.ts` (`STUDIO_HOST` becomes a list: `www.para-commute.org` and `para.ph`), `tests/unit/site-coming-soon-test.mjs`, `workers/site/README.md`.
  - Access must guard `para.ph/studio` before this reaches `main`.
  - It fails safe: until it ships, the studio on para.ph shows Coming soon.

**Checks before phase 2:**

- `https://para.ph/` shows Coming soon.
- `https://para.ph/contribute/` works, including a first save with Turnstile.
- `https://para.ph/studio/` and its variants (O6) ask for the Access login; after it, the studio shows (once PR 2 is on `main`).
- `https://www.para.ph/x?y=1` answers 302 to `https://para.ph/x?y=1`.
- `https://tiles.para.ph/health` answers.
- With an `Origin: https://para.ph` header, a tile answers 200 (PR 1 on `main`). Asked twice, it shows `cf-cache-status: HIT`.
- Resend shows `para.ph` as **Verified** (O12).

### Phase 2: the switch (one release)

- **PR 3. "para.ph is the site's address"**
  - Files: `src/features/contribute/common/public-site.ts` (`https://para.ph`), `.env.production` (`VITE_BASEMAP_HOST=https://tiles.para.ph`), `src/features/contribute/history/draw-ride-summary.ts` (`para.ph`), `workers/site/src/signboards.ts`, `public/data/signboards/LICENSE.md`, `scripts/checks/storybook-play.mjs`, `scripts/research/load-test.mjs`, the two stories, and the unit tests that check these.
  - The ride picture's text is a copy change. Tell me if you'd rather see it first.
- **PR 4. "The old address sends pages to para.ph"**
  - Files: `workers/site/src/` (a small new module beside `coming-soon.ts`, `retiring-worker.ts` or a sibling for the contributor page's worker, and `index.ts`), with unit tests.
  - Only on `www.para-commute.org`, all of these at once:
    - pages, `/contribute/` included, answer a **302** to `https://para.ph` with the same path and query;
    - files, `/data/` included, are served as now;
    - `/sw.js` keeps the retiring worker, and `/contribute/sw.js` becomes one of its own, never a copy of the map's.
  - The contributor page's retiring worker must not end a ride being recorded. The page's worker never skips waiting while a recording is open, and it serves the page from its own cache (`src/app/contribute/contribute-sw.ts`; the page sends `SKIP_WAITING` only when no recording is open, `register-worker.ts`). So the retiring worker (the coordinator's decision, 2026-12-18):
    - does not skip waiting on install; it waits for the page's `SKIP_WAITING` message, as an ordinary update does;
    - once active, clears the contributor page's caches (`para-contribute-*`), claims its windows, has no fetch handler, and unregisters itself;
    - leaves the reload to the page, which reloads on the takeover only when no recording is open, and then reaches the network and the redirect.
  - Its unit tests prove it: no `skipWaiting` outside the message handler, and the caches it clears match the contributor worker's store names.
- PR 5 (a "moved" notice on the old contributor page) was dropped with D4.
- **PR 6. Docs:** `docs/operations.md` (zones, addresses, runbooks, renewals, the deploy token's zone), `workers/*/README.md`, `CONTEXT.md`, `README.md`, and the ADR 0007 amendment.
- **PR 7. The watch** (`scripts/watch/checks.mjs`, `watch.mjs`, `tests/unit/watch-checks-test.mjs`):
  - it checks `para.ph`, and that `www.para.ph`, `para-commute.org` and `www.para-commute.org` all lead to it;
  - it checks `tiles.para.ph`;
  - it keeps checking that `www.para-commute.org/data/index.v6.json` answers **200 JSON with no redirect**, beside the same check on `para.ph`. That is what old Android apps need until the domain lapses on 2027-12-23, and PR 4 is the change that could quietly break it. Today the data check follows the `site` address (`checks.mjs`), so moving `site` to para.ph would drop the old one unless it is kept on purpose.
  - **Redirects are followed to their final address.** Today's bare-domain check (`checks.mjs`, the bare-domain part of the site check) takes one hop with `redirect: 'manual'` and wants that hop's origin to be exactly the site. Between the switch release and O17, `para-commute.org` still goes to `www.para-commute.org` first, which the release then sends on to `para.ph`: two hops, so a one-hop check would raise a false alert. PR 7 follows each redirect by hand (a few hops at most, each one a 3xx with a `Location`) and checks that the chain ends at `https://para.ph/` with Coming soon. That holds whichever order O17 and the release happen in.
    - The other way, doing O17 before the release, is not safer: it would send people to para.ph before it is the site's address, and today's watch would alert on it all the same, since it expects `www.para-commute.org`.

  It must land in the same release as PR 3, or the watch raises false alerts.
- **PR 8. Workflows** (`deploy.yml`, `deploy-tiles.yml`, `watch.yml`): comments and summary lines only. It merges alone, as `.github/` changes do.

**The cost of D4, in one line:** browser contributors are signed out, anonymous-only histories start over on para.ph, and rides still unsent in a browser at the old address are lost unless sent before the switch. The Android app is unaffected.

**Checks before the release** (PRs 3, 4 and 7 on `staging`):

- The map on staging draws from `tiles.para.ph` (`.env.production` is what staging builds with).
- The unit tests of PR 4 and PR 7 pass, and the build guard holds the content policy to `tiles.para.ph`.

PRs 3, 4 and 7 reach `main` together in one release. Then, **the same hour**, the owner steps:

- **O15. Supabase** → URL Configuration: change **Site URL** to `https://para.ph`. Keep `https://www.para-commute.org/**` in Redirect URLs until the old domain lapses, then remove it (see O22), because older Android apps still send their links there.
- **O16. Supabase** → Authentication → Emails → the "Your Para code" template: change `para-commute.org` in the footer to `para.ph`. Also (D6) set the sender to an address at para.ph in the SMTP settings, after Resend shows the domain as Verified.
- **O17.** Cloudflare → `para-commute.org` → Redirect Rules: edit the bare-domain rule's target to `https://para.ph/${1}`, status **302** for now.
- **O18.** Tell the coordinator. A session runs the checks below, then a **new Android app release** ships with `para.ph`.

**Checks after the switch:**

- `para-commute.org` and `www.para-commute.org/any/path?x=1` end at `para.ph/any/path?x=1`.
- `www.para-commute.org/data/index.v6.json` still answers **200 JSON with no redirect** (what old Android apps read; the watch keeps checking it, PR 7).
- `www.para-commute.org/contribute/` answers 302 to `https://para.ph/contribute/`.
- `www.para-commute.org/sw.js` and `/contribute/sw.js` answer 200 with JavaScript (the retiring workers), not a redirect.
- A browser that had the old contributor page open, or its offline copy, ends on `para.ph/contribute/` once no recording is open. A browser with a recording open keeps recording until it ends.
- **By hand, on a phone** (the browser suite `retire-pwa-test` plays this with a stand-in for para.ph, but not on a real phone):
  - A phone that installed the map at the old address: open it. Its update reloads the tab, and the tab lands on `para.ph` with Coming soon.
  - A phone with the old contributor page kept offline, no recording open: open it. Its update reloads the tab onto `para.ph/contribute/`.
- A password reset email arrives, from the para.ph sender, and its link lands on para.ph.
- The studio's sign-in works on para.ph.
- The maps on `https://para.ph/contribute/` and `https://para.ph/studio/` draw from `tiles.para.ph`.
- The watch is green.

**If something breaks:**

- Undo O17, and revert PR 4. The old address then serves everything again: the 302s were not remembered.
- Set the Site URL back.
- para.ph keeps working beside the old address the whole time.

### Phase 3: one week later

- **O19.** Change the two dashboard redirects (O9 and O17) to **301**.
- **PR 9:** PR 4's page redirect becomes 301. The two `sw.js` files stay unredirected. `www.para-commute.org` leaves `STUDIO_HOSTS` in `workers/site/src/coming-soon.ts`: its `/studio/` already redirects to para.ph, so only para.ph serves the editor.
- **O20.** Optional: remove `para-commute.org` from Turnstile, since no page there asks for it any more (keep it in Supabase until old apps are gone).

Phase 4 (the end of a 30-day window, and its PR 10) was dropped with D4: its work is in PR 4.

### Phase 5: after 3 months

- **PR 11.** Take `tiles.para-commute.org` out of the content policies and out of `EXTRA_ORIGINS`.
- **O21.** Then remove the `tiles.para-commute.org/*` route, its DNS record, and its rate-limit rule.
- **O22.** Before 2027-12-23: check that the Android apps in use read para.ph and that `osm.` has moved (D8), then let `para-commute.org` lapse (D5). Until then its redirects and `/data/` keep running at no cost. Also before 2027-12-23:
  - Remove `https://www.para-commute.org/**` from Supabase's Redirect URLs (O15). Left in, whoever buys the lapsed domain would be an allowed redirect for a sign-in.
  - Remove the old origins from `EXTRA_ORIGINS` in `workers/tiles/wrangler.jsonc`.
  - Remove the old hostnames from Turnstile.
  - Remove the old domain from Resend.
  - Remove the `para-commute.org` zone from Cloudflare.

## Risks

| Risk | What could happen | What prevents it |
| --- | --- | --- |
| The old domain lapses | Old Android apps and posters reach whoever buys it, and could be served a fake map | D5: it is kept, with its redirects and `/data/`, to 2027-12-23. Before it lapses, an app release that reads para.ph has replaced the old apps, and `osm.` has moved (O22, `operations.md`). Posters' QR codes that name it stop working once it lapses |
| Contributors lose unsent rides or their anonymous history | Their rides stay at the old address, which they can no longer open | Accepted by the owner (D4). Only browser contributors at the old address; the Android app is unaffected. Rides sent, or an account made, before the switch are kept |
| Old offline copy is stuck | The old contributor page keeps loading from its offline copy and never updates | The `sw.js` files are never redirected, and `/contribute/sw.js` becomes a retiring worker in the switch release (PR 4) |
| The retiring worker ends a ride being recorded | A browser recording at the old address loses the ride mid-way | Only while the tab stays open: it waits for the page's `SKIP_WAITING`, sent only when no recording is open, and leaves the reload to the page (PR 4). **Not covered:** if the phone discards the tab or the browser is killed mid-recording, the worker activates once no tab is left and the reopened page is redirected, so that ride stays unsent in the old address's IndexedDB. Accepted under D4. The worker clears Cache Storage only, never IndexedDB, so the ride is still there if it ever needs rescuing |
| Old Android apps lose the map | `/data/` on the old address starts redirecting or failing, and nobody notices | PR 4 serves files as now; the watch keeps checking `www.para-commute.org/data/index.v6.json` for 200 JSON with no redirect (PR 7) |
| A deploy outside GitHub Actions | Workers Builds, connected again, deploys `para` on its own | The owner disconnects it (What I checked) |
| The studio is open on para.ph without a login | Anyone could open the editor | PR 2 waits for O6. The Worker serves the studio only on the hosts it names. The database's own rules still apply |
| No basemap on para.ph | The map draws with no streets | PR 1 (tiles allow para.ph) reaches `main` before PR 3. The build check holds the content policy to the tiles host |
| Sign-in links land in the wrong place | An emailed link goes to the Site URL and the sign-in fails without a word | O5 before the switch. Old entries are never removed while old apps exist |
| A wrong redirect is remembered | Browsers keep a bad 301 for good | 302 for the first week (Phase 3) |
| The bot check fails on para.ph | A first save or the studio sign-in fails | O4 before anyone is sent there |
| A deploy removes the new routes | para.ph stops answering after a deploy | Routes live in the dashboard, and `wrangler.jsonc` names none, so deploys don't touch them (as with `www` today). The deploy token is scoped to `para-commute.org`, which doesn't matter while that stays true |
| The watch raises false alerts | Alerts for addresses that moved on purpose | PR 7 lands in the switch release |
| Plans still name the old address | A session builds on the old domain | Group 6 above. Each plan is updated when it is picked up |

## Open questions for you

D1 to D8 were decided on 2026-12-18, and with D4 there is no notice to word or design. Two remain:

1. Does your Cloudflare dashboard show `www.para-commute.org` under the `para` Worker as a **Route** or as a **Custom domain**? The steps above use routes, the method proven with our deploys.
2. para.ph's registrar, its expiry date, and whether auto-renew and the lock are on (O2).
