# 04: The website's counters

Status: built by the pull request from `claude/kpi-04-website-counters`, 2027-01-01. What it sends is kept only once the privacy policy is published
Type: task
Who: Opus
Blocked by: none

## What to build

The public map's counts. Read `../spec.md` ("The KPIs", "The note", "The website") first, then `src/shared/lib/error-reports.ts` and its sender. The studio and the contributor page count nothing.

1. **The counter,** a small feature of its own folder under `src/app/public-map/` or `src/shared/lib/`, whichever the import rules allow with the least code: it keeps the visit's numbers in memory and sends what is new when the page is hidden or closed, at most 10 times, with `sendBeacon`.
2. **Where it listens,** by the spec's definitions: the open trip and its card, the search field's results, `useNearRoutes` while `useRoutesNear` says `isListedFromMiddle` is false, no filter is on and the routes are loaded, and the map's `onLoadStateChange` reaching `drawn`.
3. **Off** where there is no channel, in development, with Global Privacy Control, or when the commuter turned it off. That "off" is the only thing stored, read with Zod.
4. **The switch,** from the owner's design, with a story.
5. **The weight:** a chunk of its own, fetched once the page is idle, under 2 kB gzipped and never in the first load, with a build check as `scripts/checks/build/error-reports-weight.mjs` is. What happens before it arrives is kept as numbers and handed over.

## Rules

- The counter is handed "this happened", never the trip, the words or the place.
- It never throws, and an error in it is not worth an error report.
- What a browser can't do is said in the spec: no first day, no active phones, no offline share, no refusals.

## Tests

- Unit: the 2 seconds and its edges; Vice Versa; only new numbers in a second note; `opens` in the first alone; 10 sends; a page open past midnight; each way of being off; nothing stored unless turned off.
- One browser suite: a visit that opens a trip and leaves sends one note with the spec's fields and nothing else.

## Acceptance checks

- On the Preview, a visit's note is in `para_counts_preview`.
- It reaches `main` at any time: production keeps nothing until the policy's switch (02) is on.

## Comments

- 2027-01-01, the build: the counter is `src/app/public-map/usage-counts/`, its browser checks are in `pwa-test` (`tests/e2e/lib/usage-counts.mjs`), the one suite that runs the built page.
- The sheet has no "Privacy policy" row yet: the component draws it, and `credits-and-whats-new.tsx` gives it the address once the page exists (a comment on launch-v1 02 says so).
- The Preview's acceptance check is open, as 02's is: every Preview is behind a Cloudflare Access login.
