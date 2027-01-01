# 03: The app's counters

Status: needs-info (the owner approves the plan, `../spec.md`, and designs the switch)
Type: task
Who: Opus
Where: `Roviicc/Para-mobile`, by a session that may push there
Blocked by: 02; the switch's design (spec, questions 1 and 2)

## What to build

The Android app's daily note. Read `../spec.md` ("The KPIs", "The note", "The app", "Consent and law") first. Build it as small pull requests, in this order:

1. **The rules,** in `shared/`, plain and tested: the day's counts and their ceilings, a day's end in Manila, the first day and the week's first, what is kept unsent (7 notes, 30 days), and what each answer means.
2. **The counting,** by the spec's definitions. Where each comes from today:

   | Count | From |
   | --- | --- |
   | Opens | The app's own start and stop, with the 30 minutes |
   | Trips | `ShellViewModel` (`open`, `openTapped`; not `turnTo`, which is Vice Versa, nor what it restores) and the trip's content being drawn (`OpenCard.kt`) |
   | Searches | `SearchViewModel` |
   | Routes near | `NearViewModel`: only from the commuter's own place, no filter, inside the map's bounds. Those bounds are the website's `METRO_MANILA`; the app has no copy yet |
   | Offline, refused, last checked | `MapFiles.kt`, which already tells no answer from a status. It needs to say which status, and the day of the last 200 or 304 has to be kept |
   | Tiles refused | MapLibre makes these requests itself. Check how 13.9 lets its HTTP client be watched. If it can't be without replacing it, count `para.ph` alone and say so in the spec |
   | Map load | `ParaMap.kt`. Check which of MapLibre's callbacks means "drawn" with the routes in |

3. **Sending,** with `JobScheduler` and the permission `ACCESS_NETWORK_STATE`. No new library.
4. **The switch,** from the owner's design, with its words in `strings.xml`. Off deletes the day's counts, the unsent notes and the waiting job.
5. **The rules of the repository:** `CLAUDE.md` and `README.md` say the apps touch only the published map and the tiles. Add the daily note, and that no location, route, place or typed word goes in it.

## Rules

- The counter is handed a number or "this happened", never the trip, the words or the place. A reviewer can then check the promise in one file.
- Counting can never slow, block or crash the map: a failure to count is dropped.
- Nothing about a count goes to the phone's log in a release build.
- The iPhone app reuses step 1. Its sending is a ticket of its own, once that app exists.

## Tests

- Every definition in the spec, at its edges: 1.9 and 2.1 seconds; the app left during the 2 seconds; Vice Versa; a turned phone; a restored trip; a filtered, panned or outside list; a day that ends with the app open; a week's first day on a Monday; a phone's clock put back.
- A phone that opens once and never again sends its note.
- Eight days with no signal: seven notes, one a request, never together.
- The switch off: nothing is kept and nothing is sent. On again: no `firstDay`.
- The note made here is accepted by 02's schema: keep a few of its JSON cases in both repositories.

## Acceptance checks

- A debug build pointed at staging sends one note the day after, seen in `para_counts_preview`.
- A capture of the request shows the spec's fields and nothing else, headers included.

## Comments
