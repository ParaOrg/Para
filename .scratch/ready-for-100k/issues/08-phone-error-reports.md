# 08: Hearing about errors on commuters' phones

Status: resolved
Type: decision
Who: the owner decided (B, 2026-12-16); Opus builds from `.scratch/error-reports/`

## The question

04 tells the owner when the site, the tiles or a job is down. It can't see an error that happens only on a commuter's phone: a crash, a map that fails to load on one kind of phone, a card that throws. Should the app report those?

- **A. Sentry,** the standard error-reporting service. It has a free tier (check its current limits on sentry.io). It's a new service and a new dependency, and the reports go to a company outside Cloudflare, Supabase and GitHub.
- **B. Our own:** the app sends a short error note to a small Para Worker, which keeps a count and the latest examples. No new company, but more of our own code to keep, and it uses Worker requests.
- **Later:** wait until 04 and the load test are done and real commuters are using it.

Either way, a report never carries the commuter's location, the route they looked at, or anything that identifies them. Only the error, the page, the browser and the app's version.

## Answer

**Decision: B, our own error reports** (the owner, 2026-12-16). No Sentry, no new company, no new npm package. The plan and its tickets are in [`.scratch/error-reports/`](../../error-reports/spec.md). On 2026-12-22 the owner made them a launch need: live before Coming soon lifts on `para.ph` (`.scratch/launch-v1/spec.md`).

Why now: a trackpad pinch on the owner's laptop broke the map for every Windows touchpad user, and nobody reported it. Most commuters are on budget Android phones, where a failure is seen by the commuter alone.

In short:

- **Where:** `POST /api/errors` on the site's own Worker, `para`, beside `/api/report`. Same origin as every page, so no CORS and no change to the content policies; deployed by `deploy.yml` as it is.
- **Kept in:** Workers Analytics Engine, dataset `para_errors` (previews: `para_errors_preview`), for three months, then gone. Counts by fingerprint, and the newest examples, are SQL queries.
- **Limits:** 60 requests a minute per address, since many phones share one, and 120 a minute for everyone (Rate Limiting bindings; the address is never stored), 8 KB a request, at most 5 notes a request and 3 requests a visit, bots and other sites refused, and a WAF rule on the `para.ph` zone, made and left off, as the emergency stop.
- **Cost:** inside the $5 Workers Paid plan: a few per cent of its included requests at worst, and Analytics Engine is not billed yet (the spec's "Cost").
- **On the phone:** one small module in `src/shared/lib/`, about 1 kB gzipped, off in development, on the public map and the studio. It listens to `error`, `unhandledrejection`, a chunk that failed to load on demand (`preload`), the error boundary, the map's own failures (a map that could not be made, its style, WebGL lost and not restored, nothing drawn), a published file that failed its schema (`data`) and a studio query that failed while online (`query`), dedupes per visit and sends with `sendBeacon`.
- **Read by the owner:** an hourly workflow opens an alarm issue when an error is new or spikes, and a weekly digest issue, with the watch's issue code (ticket 04; error-reports ticket 05).

**The privacy rules, which every ticket keeps:** a report carries only the error (name, message, a trimmed stack), the page, the app's version, the browser and system family, and a coarse device class. Never the commuter's location, the route, direction or place they looked at, what they typed, an account, the full user-agent string, the IP address or the country. The scrub runs on the phone before anything is queued, and again in the Worker. A new ADR amends the public map's promise in ADR 0001 (error-reports ticket 01), and the owner adds a paragraph to the privacy policy (the spec's "Privacy text"), which the `/privacy` page carries (launch-v1 ticket 02), before the page side reaches `main`.

## Comments
