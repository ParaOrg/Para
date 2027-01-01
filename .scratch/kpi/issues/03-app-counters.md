# 03: The app's counters

Status: ready-for-agent (02 is built, and the owner approved the switch's design on 2027-01-01). What it sends is kept only once the privacy policy is published
Type: task
Who: Opus
Where: `Roviicc/Para-mobile`, by a session that may push there
Blocked by: none

## What to build

The Android app's daily note. Read `../spec.md` ("The KPIs", "The note", "The app", "Consent and law") first. Build it as small pull requests, in this order:

1. **The rules,** in `shared/`, plain and tested: the day's counts and their ceilings, a day's end in Manila, the first day and the week's first, what is kept unsent (7 notes, 30 days), and what each answer means.
2. **The counting,** by the spec's definitions. Where each comes from today:

   | Count | From |
   | --- | --- |
   | Opens | The app's own start and stop, with the 30 minutes |
   | Trips | `ShellViewModel` (`open`, `openTapped`; not `turnTo`, which is Vice Versa, `back`, nor what it restores) and the trip's content being drawn (`OpenCard.kt`) |
   | Searches | `SearchViewModel` |
   | Routes near | `NearViewModel`: only from the commuter's own place, with no filter, and only when it is empty. A list with routes in it is counted nowhere, `firstDay` included |
   | Offline | The index's own request (`PublishedMapSource.map()`), which waits for the answer. Not `MapFiles.latest()`, which gives up after 3 seconds, so slow would look like offline |
   | Refused, last checked | `MapFiles.kt`. No answer and a bad status are both `Answer.None` today, apart only in its words: give it the status. The offline work has since added `Refusals.kt` (#21) and when the site last confirmed the map (`checkedAt`, #23). Use those, and keep no second copy |
   | Tiles refused | MapLibre makes these requests itself. Check how 13.9 lets its HTTP client be watched. If it can't be without replacing it, count `para.ph` alone and say so in the spec |
   | Map load | `ParaMap.kt`. Check which of MapLibre's callbacks means "drawn" with the routes in |

3. **Sending,** with WorkManager, which the app already has (#23, `DailyCheckWorker.kt`). Its daily check of the map is not an open, and counts nothing.
4. **The switch,** from the owner's design (spec, "The switch"; Figma, page "Draft: usage counts switch", part 2): the last row of Settings, in a grey box with its "Privacy policy" row, and "Download on Wi-Fi only" in the same box. On a tablet, the app's card, 480 wide. Its words in `strings.xml`. Off deletes the day's counts, the unsent notes and the waiting job, and keeps the two marks the spec names.
5. **The rules of the repository:** `CLAUDE.md` and `README.md` say the apps touch only the published map and the tiles. Add the daily note, and that no location, route, place or typed word goes in it.

## Rules

- The counter is handed a number or "this happened", never the trip, the words or the place. A reviewer can then check the promise in one file.
- Counting can never slow, block or crash the map: a failure to count is dropped.
- Nothing about a count goes to the phone's log in a release build.
- The iPhone app reuses step 1. Its sending is a ticket of its own, once that app exists.

## Tests

- Every definition in the spec, at its edges: 1.9 and 2.1 seconds; the app left during the 2 seconds; Vice Versa; a turned phone; a restored trip; a filtered or panned list; a filtered search; Back to an earlier trip; an app used across midnight, which opens the new day; a week's first day on a Monday; a phone's clock put back.
- A phone that opens once and never again sends its note, with a restart in between too.
- Eight days with no signal: seven notes, one a request, never together.
- Each answer: 204, 400, 413 and 415 delete; 403, 404, 429, 500 and none keep.
- The switch off: only the two marks are kept, and nothing is sent. On again: no `firstDay`, and no second `isWeekFirst` that week.
- The note made here is accepted by 02's schema: keep a few of its JSON cases in both repositories.

## Acceptance checks

- A debug build pointed at staging sends one note the day after, seen in `para_counts_preview`.
- A capture of the request shows the spec's fields and nothing else, headers included.

## Comments

- 2027-01-01, from 02: staging is behind a Cloudflare Access login, so a debug build pointed at it gets a 302 to the login page and its note isn't kept. Before this ticket's first acceptance check, the owner decides how a test note gets through, such as an Access rule that lets `/api/counts` on staging past the login. The app must not follow a redirect: a 302 is "anything else", and keeps the note.
- The app's first public release waits for the switch (owner, 2027-01-01).
- 2027-01-01: the switch is designed and approved, so nothing here waits on the owner. Global Privacy Control is a browser's, and has no state in the app.
