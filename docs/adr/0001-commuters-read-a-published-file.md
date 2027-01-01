---
status: accepted
date: 2026-09-22
---

# Commuters read a published file, never the database

> Amended 2026-10-07: the one `map.json` became the published map, an index and line files. See [the amendment](#amendment-2026-10-07). Since 2026-12-05 `map.json` is no longer written ([amendment](#amendment-2026-12-05)). The public map will send three things, each to Para's own Worker: the route report, when a commuter chooses to, and, decided 2026-12-22, an anonymous error report by itself when something fails ([amendment](#amendment-2026-12-22)); and, decided 2027-01-01, anonymous usage counts by itself as the page is left ([amendment](#amendment-2027-01-01)). The error report is built, and off in production until the privacy policy names it; the page's side of the other two isn't built yet.

The public map at `/` reads one static file, `public/data/map.json`, rebuilt
from the studio's tables by a nightly workflow (and by hand on demand) and
committed to `main`. Commuters never call the database. We chose this over a
live read because it keeps the promise that a commuter asks nothing of anyone
— no account, no key in the browser, no request to a backend, so no coordinate
or identity can ever be sent — and because Cloudflare serves a static file
free and without limit while the database's free tier meters egress and
pauses for idleness. The map keeps working if the database is down or paused,
and git history keeps every published version.

## Consequences

- A change the editor saves is seen by commuters when it is published, not
  the moment it is saved. For a curated map that is the right way round.
- Anything the public map needs must be in the file: when a feature needs a
  new column (links, ends, informal names), the publish script grows with it.
- The publish script refuses a file that lost more than 30% of a table's
  rows, since an empty answer from the database is a normal HTTP 200.

## Amendment, 2026-10-07

The one file became a set, the published map: `index.v4.json`, a line file
per direction under `lines/`, and the signboards. `map.json` is still written
for installed apps that have not updated. The decision stands: commuters read
static files, never the database.

## Amendment, 2026-10-16

The owner named the person on the public map a commuter (2026-10-15). The
record and its file name now say so (2026-11-10), and the links to it were
moved with it.

## Amendment, 2026-10-17

What commuters see is what was approved, then published
([ADR 0003](0003-commuters-see-approved-work.md)); the contributor page sends
recordings by choice ([ADR 0004](0004-location-leaves-the-phone-only-by-choice.md)).
The public map still sends nothing.

The published map's index became `index.v5.json`: shape 4 with the loops in. A
loop has no head or tail, which a shape-4 app's schema refuses for the whole
map, so `index.v4.json` and the older indexes are written without loops.

It is now `index.v6.json`: shape 5 with the EDSA Carousel in. Its mode,
`busway`, is one a shape-5 app's schema does not know, and it refuses the whole
map for one such row, so `index.v5.json` and the older indexes are written
without the Carousel.

## Amendment, 2026-12-05

`map.json`, shape 1, is no longer written. No app has read it since 2026-09-30, and the builds
that did ran only on the old `parapo` Worker, deleted on 2026-11-23. It was the largest file the
publish wrote and the first to pass Cloudflare's 25 MiB limit as the map grows (ADR 0014, stage
0).

## Amendment, 2026-12-22

The public map sends nothing yet. It will send two things, both to Para's own Worker and never to the
database:

- **The route report**, when a commuter chooses to send one. The Worker's side is built
  (`/api/report`, `workers/site/README.md`); the page's is not.
- **An anonymous error report**, by itself, when something fails
  ([ADR 0020](0020-pages-send-anonymous-error-reports.md)), once the page's reporter ships
  (`.scratch/error-reports/issues/03-the-page-reporter.md`).

Neither carries a coordinate or an identity, and the map itself still never makes a request to the
database.

## Amendment, 2027-01-01

The public map will send a third thing, by itself: anonymous **usage counts**, as the page is left
([ADR 0024](0024-apps-and-pages-send-anonymous-daily-usage-counts.md)), once its counter ships
(`.scratch/kpi/issues/04-website-counters.md`). They go to Para's own Worker, `/api/counts`, and production
keeps none until the privacy policy names them. A commuter can turn them off.

They carry no coordinate and no identity, and the map itself still never makes a request to the database.
