# Launch v1

Status: ready-for-agent (the owner's decisions of 2026-12-21 below; two questions remain, at the end)
Type: plan
Who: the owner (documents and dashboard steps), Opus sessions (the pull requests), editors (routes)

## The goal

Put the public map on show at `para.ph`: lift Coming soon so commuters see the map, and the studio keeps working behind its login. Launch with the routes the map has, once the launch needs below are met, and keep drawing routes after it.

## The owner's decisions (2026-12-21)

- **The next goal is Launch v1.** Coming soon was lifted once, on 2026-12-10 (#1439), and put back on 2026-12-17 (#1560). Launch v1 lifts it for good.
- **Coverage: launch with the routes we have.** There is no route-count bar before launch. The coverage push (below) goes on as ongoing work, before and after launch. On 2026-12-20 the published map (`public/data/index.v6.json` on `main`) held 41 routes, 81 directions and 241 hotspots, and it grows about 3 routes a week.
- **Date: when the launch needs are done.** No fixed date.
- **The privacy policy:** the owner has a document and sends it. A session checks it against what the code collects, then builds `/privacy` and `/terms` (ticket 02).
- **What launches:** the public map and the studio. **The contributor Android app is shelved: it is not part of the launch, and 0.6.0 is not published.** No removal work is planned until the owner answers the questions at the end.
- **Paused until after launch:** route stripes, route votes, Go here, the Apple-style plan's Group B, and CI speed phase 2 (the list is in "Paused and closed").
- **Closed as stale**, their branches kept: #877, #909, #914, #1577, #1585, #1010.
- **The walking router** (#1588, #1589) ships before launch only if it is about one day from done; a review is under way. Otherwise it is parked, and the phone's own walk (`src/features/routes/geo/street-walk.ts`, shipped with #1575) covers launch.
- **The name:** the web launch is "Para". The owner sees the IP lawyer about the PARA trademark before Google Play (`.scratch/commuter-app/issues/10-google-play-account-and-first-upload.md`).

## The launch checklist

Everything that must be true before Coming soon is lifted. Status as read from the repo, GitHub and the live site on 2026-12-21.

| # | Item | Who | Status | Ticket or PR |
| --- | --- | --- | --- | --- |
| 1 | **para.ph is the site's address**, and every old address leads to it | Owner, Opus | Done in the 2026-12-20 release (#1599). Live on 2026-12-21: `www.para.ph`, `para-commute.org` and `www.para-commute.org` each answer 302 to `para.ph` with the path kept. Not checkable from here: Supabase's Site URL and the email sender at para.ph (O15, O16), owner to confirm. The redirects become 301 from about 2026-12-27 (Phase 3: O19 and PR 9) | [para-ph-domain](../para-ph-domain/README.md) |
| 2 | **The lift pull request** is built, reviewed and waiting on `staging` | Opus | Not started | [01](issues/01-lift-coming-soon.md) |
| 3 | **The privacy policy and terms** are on the site, checked against the code | Owner sends the document; then Opus | Waiting on the document (needs-info since 2026-10-28). No policy page exists in the repo | [100k 06](../ready-for-100k/issues/06-privacy-policy-draft.md), [02](issues/02-privacy-and-terms-pages.md) |
| 4 | **Workers Paid** is on | Owner | Done 2026-12-18 (`docs/operations.md`, Costs and limits) | [100k 07](../ready-for-100k/issues/07-owner-launch-settings.md) |
| 5 | **The load test's full run** at launch traffic | Opus | Only the smoke run (2026-10-28). Unblocked since Workers Paid. Its command still names the old addresses: run it against `https://staging-para.para-ph-info.workers.dev` and `https://tiles.para.ph` | [100k 03](../ready-for-100k/issues/03-load-test-on-staging.md) |
| 6 | **The tiles rate limit** on `tiles.para.ph`, with the threshold from item 5 | Owner, after 5 | Not confirmed in the repo | [100k 07](../ready-for-100k/issues/07-owner-launch-settings.md), [para-ph-domain O11](../para-ph-domain/README.md) |
| 7 | **Alerts reach the owner** | Owner | The watch and the alert issues are live (100k 04, resolved). 07's notifications box is unticked. GitHub runs the watch hours apart, not every 15 minutes: alert #997 ("the watch missed its own runs") has been open since 2026-11-13, last gap 7.1 hours | [100k 04](../ready-for-100k/issues/04-alerts.md), [100k 07](../ready-for-100k/issues/07-owner-launch-settings.md), #997 |
| 8 | **The Supabase plan's limits** cover the editors' and contributors' sign-ins | Owner | The owner said on 2026-12-14 that the plan is paid; ticket 01 is unfilled and `docs/operations.md` still says Free | [100k 01](../ready-for-100k/issues/01-supabase-plan-limits.md) |
| 9 | **Workers Builds is disconnected** from `para` and `para-tiles`, so only GitHub Actions deploys | Owner | Open (`docs/operations.md`, How the site deploys) | – |
| 10 | **Two-factor and recovery codes** on every account | Owner | Unticked (`docs/operations.md`, Account safety checklist) | [100k 07](../ready-for-100k/issues/07-owner-launch-settings.md) |
| 11 | **Search Console** has a Domain property for `para.ph`, checked by a DNS TXT record | Owner | Unknown (an optional step, O14) | [para-ph-domain O14](../para-ph-domain/README.md) |
| 12 | **`staging` is tested as a whole** before the release: `npm run check` and every browser suite, on CI | Opus | Each release | `docs/agents/how-we-work.md` |

Not launch blockers, tracked here so they are not lost:

- **Errors on commuters' phones** (100k 08). The owner chose option B, Para's own reports, on 2026-12-16. The plan is #1526, open and unmerged, and the ticket on `staging` still says needs-info. Nothing is built. Whether it must be live at launch is a question below.
- **The walking router:** see the decisions.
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

The lift PR (01) is the inverse of #1560, adapted to today's Worker. It reaches `main` in a release the owner merges.

1. Every checklist item is done. The owner gives the go.
2. The lift PR merges into `staging`. On staging, the watch's dry-run against production fails until the release, as expected.
3. The release `staging` → `main`, with a What's new entry for commuters. The owner merges it.
4. Within the hour, a session checks:
   - `https://para.ph/` shows the map, with no `X-Robots-Tag: noindex`;
   - `/sw.js` on para.ph is the map's offline worker, not the retiring worker; `/whats-new.json` answers 200;
   - `https://para.ph/studio/` still asks for the Access login, and `para.para-ph-info.workers.dev/studio/` doesn't serve the editor;
   - `www.para-commute.org` still redirects its pages, serves `/data/index.v6.json` with no redirect, and keeps both retiring workers;
   - the map draws its tiles from `tiles.para.ph` on a phone;
   - the watch is green.
5. **Search Console** (owner): in the `para.ph` property, inspect `https://para.ph/` and request indexing. If the old domain's property is verified, use its Change of Address tool once the old redirects are 301 (Phase 3).
6. **For the first 48 hours,** the owner and the coordinator watch the alert issues, and the Workers and R2 usage on Cloudflare's dashboard. The watch can run hours late (#997), so check by hand on launch day.

**Rollback:** revert the lift PR on `staging` and release it. That puts Coming soon, `noindex` and the retiring worker back on para.ph, as #1560 did on 2026-12-17. A phone that installed the map meanwhile finds the retiring worker at its next update check and returns to Coming soon.

## Paused and closed

Paused until after launch (the PRs stay open as drafts):

- Route stripes: #1517, #1531 (`.scratch/route-lines-by-mode/`).
- Route votes: #1558, #1561, #1568.
- Go here: #903 (`.scratch/go-here/`).
- The Apple-style plan's Group B (brighter category colours, area tints, label type, a train station marker), which waits on the owner's Figma anyway.
- CI speed phase 2 (`.scratch/ci-speed/phase-2-plan.md`).
- The contributor Android app: shelved, 0.6.0 not published.

Closed as stale, branches kept: #877 (the Expo app spike), #909 and #914 (route reports, replaced by votes), #1577 and #1585 (walking spikes, never meant to merge), #1010 (the first-timer tips draft).

## Owner decisions

Decided on 2026-12-21: coverage (launch with what we have), the date (when the needs are done), the privacy policy (the owner sends the document), and the Android app (shelved). Still open:

1. **The contributor page on the web:** does `/contribute/` stay on para.ph at launch, or go with the Android app? And is `android/` removed from the repo, or only shelved? Until you answer, nothing is removed and the lift PR leaves `/contribute/` as it is.
2. **Error reports** (100k 08, option B, #1526): live before launch, or right after it?

## Comments
