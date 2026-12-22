# Launch v1

Status: ready-for-agent (the owner's decisions of 2026-12-21 and 2026-12-22 below; no question is open)
Type: plan
Who: the owner (documents and dashboard steps), Opus sessions (the pull requests), editors (routes)

## The goal

Put the public map on show at `para.ph`: lift Coming soon so commuters see the map, and the studio keeps working behind its login. Launch with the routes the map has, once the launch needs below are met, and keep drawing routes after it.

## The owner's decisions (2026-12-21)

- **The next goal is Launch v1.** Coming soon was lifted once, on 2026-12-10 (#1439), and put back on 2026-12-17 (#1560). Launch v1 lifts it for good.
- **Coverage: launch with the routes we have.** There is no route-count bar before launch. The coverage push (below) goes on as ongoing work, before and after launch. On 2026-12-20 the published map (`public/data/index.v6.json` on `main`) held 41 routes, 81 directions and 241 hotspots, and it grows about 3 routes a week.
- **Date: when the launch needs are done.** No fixed date.
- **The privacy policy:** the owner has a document and sends it. A session checks it against what the code collects, then builds `/privacy` and `/terms` (ticket 02).
- **What launches:** the public map and the studio. **The contributor Android app is shelved: it is not part of the launch, and 0.6.0 is not published.**
- **Owner's wish (2026-12-21): `/contribute/` goes; the contributor flow returns in the commuter app's Record tab.** How it goes was question 1, answered on 2026-12-22 (below).

## The owner's decisions (2026-12-22)

- **The contributor page and the Android app: off in production, code kept** (question 1). Take `/contribute/` and the Android app off now and keep their code. The contributor flow is merged into the commuter app later, with its account, as the Record tab: one app. The studio stays its own thing. Recorded in [ADR 0019](../../docs/adr/0019-the-contributor-page-and-app-are-off-for-launch.md); built by the pull requests `claude/contribute-off` (the site Worker: `/contribute/` redirects to the map on the production site, `/contribute/sw.js` retires the page's offline copy, the public map draws no App tabs there; staging and every Preview keep the page) and `claude/contributor-app-manual` (`contributor-app.yml` runs only by hand).
- **Error reports from phones must be live before launch** (question 2). They are checklist item 15. The plan is [error-reports](../error-reports/spec.md). The owner answered its three questions the same day, each as recommended: the page's reporter is a chunk of its own under 2 kB, error reports are released before Coming soon lifts, and the alarms are public GitHub issues ([ADR 0020](../../docs/adr/0020-pages-send-anonymous-error-reports.md)).
- **Paused until after launch:** route stripes, route votes, the Apple-style plan's Group B, and CI speed phase 2 (the list is in "Paused and closed").
- **Commuter search and Go here are in the launch** (later on 2026-12-21): the owner approved the Figma proposal "Proposal: Commuter search" (`5385:2707`) with every recommendation, and brought Go here back from "Paused". The plan and its tickets are in [commuter-search](../commuter-search/README.md); Go here's are in [go-here](../go-here/README.md). #903 (Go here's first ticket) is closed, superseded: the logic it held is on `staging` since 2026-12-10.
- **Closed as stale**, their branches kept where they still exist: #877, #909, #914, #1577, #1585, #1010.
- **The walking router** (#1588, #1589) is parked until after launch: its review found 12 to 18 hours of work before commuters would see it. The phone's own walk (`src/features/routes/geo/street-walk.ts`, shipped with #1575) covers launch.
- **The name:** the web launch is "Para". The owner sees the IP lawyer about the PARA trademark before Google Play (`.scratch/commuter-app/issues/10-google-play-account-and-first-upload.md`).

## The launch checklist

Everything that must be true before Coming soon is lifted. Status as read from the repo, GitHub and the live site on 2026-12-21.

| # | Item | Who | Status | Ticket or PR |
| --- | --- | --- | --- | --- |
| 1 | **para.ph is the site's address**, and every old address leads to it | Owner, Opus | Done. The 2026-12-20 release (#1599) made para.ph the address. The owner's steps were done on 2026-12-20 and 21: Supabase's Site URL is `https://para.ph` (O15); email comes from `no-reply@para.ph` through Resend, and a test email arrived (O16); the bare `para-commute.org` redirects to para.ph (O17); Always Use HTTPS is on. Live on 2026-12-21: `www.para.ph`, `para-commute.org` and `www.para-commute.org` each answer 302 to `para.ph` with the path kept. Open: the switch from 302 to 301, due from about 2026-12-27 (Phase 3: O19 and PR 9) | [para-ph-domain](../para-ph-domain/README.md) |
| 2 | **The lift pull request** is built, reviewed and waiting on `staging` | Opus | Not started | [01](issues/01-lift-coming-soon.md) |
| 3 | **The privacy policy and terms** are on the site, checked against the code | Owner sends the document; then Opus | Waiting on the document (needs-info since 2026-10-28). No policy page exists in the repo. With the contributor page off (ADR 0019) the page must also say: rides a phone saved but had not sent stay on that phone, unsent; and a contributor can't sign out or delete their contributions in the app until Record returns, so it says how to ask Para for deletion | [100k 06](../ready-for-100k/issues/06-privacy-policy-draft.md), [02](issues/02-privacy-and-terms-pages.md) |
| 4 | **Workers Paid** is on | Owner | Done 2026-12-18 (`docs/operations.md`, Costs and limits) | [100k 07](../ready-for-100k/issues/07-owner-launch-settings.md) |
| 5 | **The load test's full run** at launch traffic | Opus | Only the smoke run (2026-10-28). Unblocked since Workers Paid. Its command still names the old addresses: run it against `https://staging-para.para-ph-info.workers.dev` and `https://tiles.para.ph` | [100k 03](../ready-for-100k/issues/03-load-test-on-staging.md) |
| 6 | **The tiles rate limit** on `tiles.para.ph`, with the threshold from item 5 | Owner, after 5 | Not confirmed in the repo | [100k 07](../ready-for-100k/issues/07-owner-launch-settings.md), [para-ph-domain O11](../para-ph-domain/README.md) |
| 7 | **Alerts reach the owner** | Owner | The watch and the alert issues are live (100k 04, resolved). 07's notifications box is unticked. GitHub runs the watch hours apart, not every 15 minutes: alert #997 ("the watch missed its own runs") has been open since 2026-11-13, last gap 7.1 hours | [100k 04](../ready-for-100k/issues/04-alerts.md), [100k 07](../ready-for-100k/issues/07-owner-launch-settings.md), #997 |
| 8 | **The Supabase plan's limits** cover the editors' and contributors' sign-ins | Owner | The owner said on 2026-12-14 that the plan is paid; ticket 01 is unfilled and `docs/operations.md` still says Free | [100k 01](../ready-for-100k/issues/01-supabase-plan-limits.md) |
| 9 | **Workers Builds is disconnected** from `para` and `para-tiles`, so only GitHub Actions deploys | Owner | Open (`docs/operations.md`, How the site deploys) | – |
| 10 | **Two-factor and recovery codes** on every account | Owner | Unticked (`docs/operations.md`, Account safety checklist) | [100k 07](../ready-for-100k/issues/07-owner-launch-settings.md) |
| 11 | **Search Console** has a Domain property for `para.ph`, checked by a DNS TXT record | Owner | Unknown (an optional step, O14) | [para-ph-domain O14](../para-ph-domain/README.md) |
| 12 | **`staging` is tested as a whole** before the release: `npm run check` and every browser suite, on CI | Opus | Each release | `docs/agents/how-we-work.md` |
| 13 | **Commuter search**: the field in the sheet, chips and recents, routes in search, grouped results and their states, one place card | Opus (02: Sonnet) | Planned 2026-12-21; tickets 01 to 09 ready-for-agent. The privacy page (item 3) says recent searches stay on the phone | [commuter-search](../commuter-search/README.md) |
| 14 | **Go here**: the options list, honest walking, the trip from an option, other routes, re-plan, location off | Opus | Ticket 01 built (2026-12-10); 02, 03, 04, 05, 10 and 11 ready-for-agent, after item 13's ticket 08 | [go-here](../go-here/README.md) |
| 15 | **Error reports from phones** are live (100k 08, option B, Para's own reports): a launch need since the owner's answer of 2026-12-22 | Opus | Planned; tickets 01 to 05 and 07 are for launch, in the order of the plan's table | [error-reports](../error-reports/spec.md), [100k 08](../ready-for-100k/issues/08-phone-error-reports.md), [ADR 0020](../../docs/adr/0020-pages-send-anonymous-error-reports.md) |
| 16 | **The contributor page and the Android app: off in production, code kept** | Opus | Built 2026-12-22, on `staging` once its two pull requests merge; production changes with the next release | `claude/contribute-off`, `claude/contributor-app-manual`, [ADR 0019](../../docs/adr/0019-the-contributor-page-and-app-are-off-for-launch.md) |

Not launch blockers, tracked here so they are not lost:

- **Coverage:** see the next section.

## The coverage push (ongoing)

Editors draw routes in the studio's Playground and publish them; the nightly publish puts them on the public map. Two sources are already in the studio:

- **Old Para routes:** "Start from an old Para route" (`src/features/studio/old-para-routes/`, `.scratch/old-para-routes/spec.md`). 1,737 routes from the old app: 1,445 jeepney, 278 bus, 14 UV Express. 902 have a drawn line and 49 were verified.
- **OSM routes:** "Start from an OSM route" and the OSM routes page (`/studio/?view=osm-routes`, `.scratch/osm-routes-page/spec.md`). 1,022 route files. The page marks a route "In Para" once a Para route links to it (`osm_route_link`).

**How an editor works through them:**

1. Pick a corridor or an area, and work through it whole, so a commuter there finds every ride.
2. Look for the route in both sources. Start from the better line: an old Para line marked verified, or an OSM route that isn't clipped.
3. In the Playground, check the line against the basemap and Satellite. Set the head and tail terminals and the hintuans; draw both directions, or mark it a loop.
4. Publish. It is on the map after the next nightly publish.

**How progress is counted:** from the published index on `main`, never from the database, so the count is what commuters see:

```
git show origin/main:public/data/index.v6.json | node -e "const j=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(new Set(j.variants.map(v=>v.route_id)).size,'routes',j.variants.length,'directions',j.stops.length,'hotspots',j.published_at)"
```

Once a week, a session appends the count to [03](issues/03-coverage-push.md). Old Para routes have no "In Para" link like OSM's, so how many of them are drawn can't be counted yet.

**An optional tool, which needs the owner's yes:** pre-draft old Para lines into the Playground, one area at a time, so an editor checks and publishes in place of drawing from a search. [04](issues/04-pre-draft-old-para-lines.md) has the idea and its risks. Nothing is built until the owner says yes.

## Launch day

The lift PR (01) is the inverse of #1560, adapted to today's Worker. Do not `git revert` #1560: it predates `old-address.ts`, `STUDIO_HOSTS` and the para.ph move. It reaches `main` in a release the owner merges.

1. Every checklist item is done. The owner gives the go.
2. The lift PR merges into `staging`. On staging, the watch's dry-run against production fails until the release, as expected.
3. The release `staging` → `main`, with a What's new entry for commuters. The owner merges it.
4. Within the hour, a session checks:
   - `https://para.ph/` shows the map, with no `X-Robots-Tag: noindex`;
   - `/sw.js` on para.ph is the map's offline worker, not the retiring worker; `/whats-new.json` answers 200;
   - `https://para.ph/studio/` still asks for the Access login, and `para.para-ph-info.workers.dev/studio/` doesn't serve the editor;
   - `www.para-commute.org` still redirects its pages, serves `/data/index.v6.json` with no redirect, and keeps both retiring workers;
   - `https://para.ph/contribute/` answers 302 to `/`, `/contribute/sw.js` is the contributor page's retiring worker, and the map draws no App tabs;
   - the map draws its tiles from `tiles.para.ph` on a phone;
   - the watch is green.
5. **Search Console** (owner): in the `para.ph` property, inspect `https://para.ph/` and request indexing. If the old domain's property is verified, use its Change of Address tool once the old redirects are 301 (Phase 3).
6. **For the first 48 hours,** the owner and the coordinator watch the alert issues, and the Workers and R2 usage on Cloudflare's dashboard. The watch can run hours late (#997), so check by hand on launch day.

**Rollback:** revert the lift PR on `staging` and release it. That puts Coming soon, `noindex` and the retiring worker back on para.ph, as #1560 did on 2026-12-17. A phone that installed the map meanwhile finds the retiring worker at its next update check and returns to Coming soon. Never `git revert` #1560 itself, to lift or to roll back: it predates `old-address.ts`, `STUDIO_HOSTS` and the para.ph move.

## Paused and closed

Paused until after launch (the PRs stay open as drafts):

- Route stripes: #1517, #1531 (`.scratch/route-lines-by-mode/`).
- Route votes: #1558, #1561, #1568.
- The Apple-style plan's Group B (brighter category colours, area tints, label type, a train station marker), which waits on the owner's Figma anyway.
- CI speed phase 2 (`.scratch/ci-speed/phase-2-plan.md`).
- The walking router: #1588, #1589 (`.scratch/walking-router/`).
- The contributor page and the contributor Android app: off in production, code kept (ADR 0019); 0.6.0 not published.

Closed as stale, branches kept where they still exist: #877 (the Expo app spike), #909 and #914 (route reports, replaced by votes), #1577 and #1585 (walking spikes, never meant to merge), #1010 (the first-timer tips draft).

## Owner decisions

Decided on 2026-12-21: coverage (launch with what we have), the date (when the needs are done), the privacy policy (the owner sends the document), the Android app (shelved), and the wish that `/contribute/` goes and returns as the commuter app's Record tab.

Decided on 2026-12-22 (the owner), the two questions that were open:

1. **How the contributor page goes:** off in production, code kept. `/contribute/` and the Android app come off now; the code stays for the Record tab, which returns in the commuter app with its account (ADR 0019).
2. **Error reports** (100k 08, option B, #1526): live before launch (checklist item 15).

No question is open.

## Comments
