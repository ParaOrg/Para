---
status: accepted
date: 2026-12-22
---

# Pages send anonymous error reports to Para's own Worker

Amends [ADR 0001](0001-commuters-read-a-published-file.md) and
[ADR 0004](0004-location-leaves-the-phone-only-by-choice.md). A trackpad pinch once broke the map for
every Windows touchpad, and nobody said so. Most commuters are on budget Android phones, where a map
that fails to draw is seen by the commuter and by no one else, and the watch checks Para from outside,
so it can't see a phone. On 2026-12-16 the owner chose to hear about these failures with Para's own
code. On 2026-12-22 the owner made it a launch need: error reports are live before Coming soon lifts.

This records the decision; the plan and what is built so far are in `.scratch/error-reports/spec.md`.

## The options

- **A. Sentry.** Ready-made, but a new service, a new dependency, and reports held by one more company.
- **B. Para's own** (chosen). A short note to the site's own Worker. No new company and no new npm
  package, but more code of Para's to keep.

## Decision

- **The public map and the studio send a short, anonymous error report when something fails**, to
  `POST /api/errors` on the site's Worker, `para`, beside `/api/report`. It is the page's own origin, so
  there is no CORS and no change to a content policy.
- **The reports are kept in Workers Analytics Engine for three months**, then gone, with no clean-up job.
  Production writes to the dataset `para_errors`; staging and every Preview to `para_errors_preview`.
- **A report carries only:**
  - the page, and what kind of failure it was;
  - the error's name, its message and a trimmed stack, scrubbed;
  - the app's version;
  - the browser's and the system's family and major version;
  - a coarse device class: the pixel ratio, touch or mouse, memory in three sizes, installed app or tab;
  - for a map failure, the graphics family, and whether the browser's zoom had changed;
  - how often it happened in the visit, and how long after opening.
- **A report never carries** the location, the route, direction or place looked at, what was typed, the
  address beyond the page, the full user-agent string, the IP address, the country, an account, a cookie
  or anything stored on the phone. The IP address reaches Cloudflare's rate limiter in memory only.
- **The scrub runs twice**: on the phone before anything is queued, and again in the Worker, which never
  trusts the page. It cuts addresses, ids, coordinates, long numbers, emails and every quoted string.

## Proposed, awaiting the owner

The owner has not answered these three. Each is the plan's recommendation, not a decision
(`.scratch/error-reports/spec.md`, "Owner questions").

1. **The page's reporter is a chunk of its own**, outside the 420 kB budget and capped at 2 kB gzipped,
   rather than a higher budget or bytes won back first.
2. **The reporter reaches production before Coming soon lifts**, once the privacy page names error
   reports, rather than together with the lift.
3. **Alarms and a weekly digest are public GitHub issues**, made hourly by a workflow,
   `error-reports.yml`, with the watch's issue code, and kept for good, rather than a private panel in the
   studio.

## Consequences

- **The public map no longer sends nothing.** On its own it sends this one thing, and only when something
  fails. It still never sends a coordinate or an identity, and never calls the database.
- **The privacy policy must say so** before a page that sends reports reaches production.
- **The cost stays inside the Workers Paid plan.** At 100,000 visits a month with an error on every one,
  reports would be about 3% of its included requests. Analytics Engine isn't billed yet.
- **Anyone can send a report.** Nothing proves one came from Para's page, so the plan limits what a forged
  one can do: fixed fields and lengths, 60 requests a minute from one address and 120 a minute from
  everyone at each Cloudflare location. If the alarms become issues, what an issue may hold is limited too:
  a title of fixed words, the error's name and its fingerprint, and the message inside a code block with no
  mention or link that works.
- **The emergency stop is a WAF rule** on the `para.ph` zone, "Stop error reports", made by the owner and
  left off. Turned on, it blocks `/api/errors` before the Worker runs. It doesn't cover the `workers.dev`
  addresses.
- **What it won't catch:** a first script that never loads, a gesture that does nothing without an error,
  and a crash of the browser itself.
