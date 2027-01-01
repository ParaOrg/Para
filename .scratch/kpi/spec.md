# Usage counts: knowing whether Para helps

Status: **approved by the owner on 2027-01-01,** with one change: the weekly digest is private. Built so far: the records (01), the Worker's `/api/counts` (02), which keeps nothing in production, the website's counters and their switch (04), and the weekly digest's script (05), which waits on `para-numbers`. The answers are at the end.

The owner's choices so far: measure the commuter's KPIs without PostHog or any third party, the way error reports work ([ADR 0020](../../docs/adr/0020-pages-send-anonymous-error-reports.md)), kept three months, with no phone ID, no location, nothing typed and no IP address kept; and don't rebuild what Play Console gives. The record is [ADR 0024](../../docs/adr/0024-apps-and-pages-send-anonymous-daily-usage-counts.md).

"The app" below is the Android app, `Roviicc/Para-mobile`, read at commit `7a444cf`, and for its offline work (#21 and #23, merged since) at `cc762d1`. Paths marked *(app)* are in that repository.

## In short

- **One question matters most:** how many trips are looked up each week. Eight more numbers say why it moves.
- The app adds up a day on the phone, and sends one note the next day. The website sends its counts as the page is left.
- The notes go to Para's own Worker, `POST /api/counts`, and are kept three months.
- The owner reads a digest once a week, as an issue in a **private** GitHub repository.
- **The website counts too,** with fewer counts and nothing stored on the phone but the switch's "off". The website is where commuters will be until the app is on Play, and after. Without it the main number would leave out most of Para's use.

## The KPIs

**Words used here.**

- **A day** is a day in Manila. **A week** is Monday to Sunday, as in the error digest (`scripts/watch/error-digest.mjs`).
- **An open**: the app comes to the front after a fresh start, or after 30 minutes or more away. Shorter absences are the same open. An app still open at midnight has its new day's first open at its first use after midnight. On the website, an open is one loading of the page.
- **A phone-day**: one phone, one day it was opened. Each of the app's notes is one.
- **Sum** means over production's notes for the week's days. Analytics Engine keeps a sample when notes come very fast, so every sum is weighted by `_sample_interval`, as the error digest's are.

### 1. Trips looked up per week (the north star)

- **Definition:** a *trip* (the glossary's word: a direction opened as a card) whose card has been on the screen for 2 seconds.
  - The 2 seconds start when the trip's own content is drawn, not at the tap, so a slow phone isn't counted for waiting at "Opening the route…". They stop while the app is out of sight.
  - Vice Versa doesn't count again: it is the same route turned round. Another route opened from the card does.
  - A trip put back by Android, or redrawn because the phone was turned, doesn't count. Nor does Back to a trip that was under this one. Opening the same trip again later does: remembering which trips were seen would mean keeping a list of routes on the phone.
  - At most 20 a day from one phone, and 20 from one visit.
- **Source:** the app's and the website's notes, `trips`.
- **Formula:** sum of `trips`. Shown for the app, the website and both.
- **Decides:** whether Para is growing in use, and whether a release helped or hurt. It is the number to look at first.

**Why 2 seconds.** The card says its answer at the top: from, to, distance, time and fare. Two seconds is about enough to read that, and longer than it takes to see that a wrong line was tapped and press Back. At 0 every slip of the finger on a crowded map counts. At 5, a commuter who only wanted the fare and left is lost, and that is a success. This is a judgement, not a measurement, so the note also counts trips closed sooner, or before they were drawn (`tripsShort`), and the digest shows their share: `tripsShort` ÷ (`trips` + `tripsShort`). After four weeks: if under 10% are closed early, the threshold hardly matters and stays. If over 30% are, people are opening the wrong trips, and that is a design problem to look at before the threshold is touched.

### 2. First-use success

- **Definition:** of the phones that opened the app for the first time, the share that reached a route card or a trip that same day. A route card counts once a list with at least one route has been up for 2 seconds: routes here, or a hintuan's card. A routes near list doesn't count, though it is often the answer: round the middle of the map it appears by itself, and round the commuter it would tell Para that one of its routes was near them (KPI 5). A trip opened from it does count.
- **Source:** the app's notes, `firstDay`: `trip`, `routes` (a route card but no trip) or `none`. It is there on a phone's first day only.
- **Formula:** (`trip` + `routes`) ÷ all with a `firstDay`. The share with `trip` is shown beside it.
- **Decides:** whether the first screen, the location question and the search need work before any money or effort goes into getting more installs.
- **It misses in both directions.** Low, for someone who read the routes near list and opened nothing. High, because a phone whose maker stops background work, or that is uninstalled the same day, never sends its first day, and those are more often the disappointed ones. Watch where it is heading more than its height.
- **The first day, not the first open:** someone who installs at home and tries again at the terminal has succeeded, and a day needs no record of sessions. Reinstalling counts as a first use again, since the app keeps no backup (`AndroidManifest.xml`, *(app)*).
- **Not on the website:** telling a first visit from a second would mean storing something on the phone for it.

### 3. Trips per active phone

- **Definition:** trips looked up in the week, for each phone that opened the app that week.
- **Source:** the app's notes, `trips` and `isWeekFirst`.
- **Formula:** sum of `trips` ÷ sum of `isWeekFirst`. The second is the week's active phones: each phone says yes once a week, and nothing else about itself.
- **Decides:** whether growth is more phones or more use. Falling while installs rise means people try Para and don't rely on it.
- Play Console's own active users aren't used here: they include phones with the switch off, which send no trips.

### 4. Searches with no result

- **Definition:** a search is one opening of the search field in which 2 letters or more rested for a second. One with the filter on isn't counted, since the filter may be why. It found nothing if nothing was listed for the last words that rested, and nothing was picked. The words are never counted, stored or sent.
- **Source:** both, `searches` and `searchesNone`.
- **Formula:** sum of `searchesNone` ÷ sum of `searches`. App and website apart: the website's search also finds streets and landmarks, the app's only routes and places (`SearchViewModel.kt`, *(app)*).
- **Decides:** whether the next work is more aliases and places, or more routes. It can't say which place was missing. The route report, which a commuter writes on purpose, is the way to learn that.

### 5. Empty "routes near"

- **Definition:** how many opens, in every 100, gave a list from the commuter's own place with no route within 400 m.
  - Counted at most once an open, 2 seconds after the first list from their own place.
  - Only once the published map is in: until then every list is empty.
  - Not counted: a list from the middle of the map (panning makes many, some over water), and one with the filter on (the filter may be why it is empty).
- **Source:** both, `nearEmpty`, against `opens`.
- **Formula:** sum of `nearEmpty` ÷ sum of `opens`.
- **Decides:** how much of where commuters stand Para doesn't cover yet, and so whether editors should draw new routes before refining old ones. It doesn't say where, by design.
- **What it gives up.** The cleaner number is empty lists out of all lists. But a list with routes in it says the phone stood within 400 m of a Para route, so near Metro Manila, and that is a location. So a list that found something is not counted, and nor is a phone outside Metro Manila left out. Opens with the location off are in the bottom, so the number reads low. Watch whether it moves, not its height (answer 7).

### 6. Map load time

- **Definition:** from the start of the app or page to the first time the streets and Para's routes are both drawn. For the app, the day's first fresh start. Six sizes: `2`, `4`, `8`, `15`, `30` (drawn within so many seconds) and `none` (not drawn by 30 seconds, or left undrawn after 4 or more). Left sooner than 4 seconds: not recorded.
- **Source:** both, `mapLoad`.
- **Formula:** the share within 4 seconds, and the share over 8 seconds or `none`. On the website the clock stops at its own `drawn`, when the routes are in; the last streets may still be coming. 8 and 30 are the website's own "seems slow" and "couldn't load" (`src/features/routes/map/map-load-state.ts`).
- **Decides:** whether speed is the next work, and whether a release made it worse.

### 7. Offline share

- **Definition:** of the app's opens, those where the phone asked `para.ph` for the map and nothing answered at all. That is the signal as the commuter has it, which the phone's own "connected" doesn't tell. A refusal or an error is an answer, and doesn't count.
- **Source:** the app's notes, `opensOffline` and `opens`.
- **Formula:** sum of `opensOffline` ÷ sum of `opens`.
- **Decides:** how much the offline map matters, and whether to offer its download sooner (about 80 MB, `docs/published-map-contract.md`).
- **Not on the website:** a page with no signal can't send, so its number would always be too low.

### 8. Stale-map share

- **Definition:** of phone-days, those that ended with more than 14 days since the phone last heard from `para.ph` that its map was current (a new map, or "unchanged").
- **Why not the map's own date:** that date moves only when the content does (`MapAge.kt`, *(app)*), so in a quiet fortnight every phone would look stale.
- **Source:** the app's notes, `isStale`. The app keeps when the site last confirmed its map (`checkedAt`, *(app)*).
- **Formula:** sum of `isStale` ÷ number of notes.
- **Decides:** whether the app should warn about old routes and fares, or refresh in the background. Expect it near zero. If it isn't, refreshing is broken.

### 9. Refusals (429s)

- **Definition:** how many times `para.ph` or `tiles.para.ph` answered "too many requests" to this phone, up to 50 a day.
- **Source:** the app's notes, `refused`. The total of every refusal is already in Cloudflare (`docs/operations.md`, "A commuter or a script is being refused (429)"); the notes add what it can't say, how many phones were hit. Not on the website: one visit can send several notes, so a share of them would mean nothing.
- **Formula:** the share of phone-days with `refused` above 0.
- **Decides:** whether to raise `DATA_LIMIT` or `TILES_LIMIT`. Many phones with a few each is a crowd behind one mobile network's address. Cloudflare's total high with few phones hit is a script.

### From somewhere else, and not rebuilt

| KPI | Where | Decides |
| --- | --- | --- |
| Installs and losses (user acquisitions, user loss) | Play Console → Statistics | Whether the listing and word of mouth work, and whether people leave |
| Active devices, daily and monthly users | Play Console → Statistics | The size of the audience, and, against the digest's active phones, roughly how many left the switch on |
| Retention (7-day, for one) | Play Console → Statistics | Whether Para is kept. The notes can't tell: they don't link days |
| Ratings and reviews | Play Console | What people say is wrong |
| Crashes and freezes (ANRs) | Play Console → Android vitals | Whether a release must be fixed or stopped |
| The website's requests, and all 429s | Cloudflare → `para`, `para-tiles` → Metrics | Traffic, cost and the limits |
| What breaks on the website | The error digest (ADR 0020) | What to fix |

Google's definitions: [app statistics](https://support.google.com/googleplay/android-developer/answer/139628) and [Android vitals](https://support.google.com/googleplay/android-developer/answer/9844486), read 2027-01-01.

## The note

A JSON object, under 1 KB. The app sends one a day. The website sends up to ten a visit, each with only what is new since the last, so that everything adds up; only the first has `opens: 1`.

| Field | Values | App | Website |
| --- | --- | --- | --- |
| `schema` | `1` | yes | yes |
| `source` | `android`, `website` (`iphone` later) | yes | yes |
| `day` | `2027-02-03`, the day counted, in Manila | yes | yes, the day it is sent |
| `version` | the app's `0.1.0`, or the website's build id, as in an error report | yes | yes |
| `opens` | 0–20 | 1 or more | 1, then 0 |
| `opensOffline` | 0–20 | yes | – |
| `trips` | 0–20 | yes | yes |
| `tripsShort` | 0–20, closed before 2 seconds or before it was drawn | yes | yes |
| `searches` | 0–20 | yes | yes |
| `searchesNone` | 0–20 | yes | yes |
| `nearEmpty` | 0–20 | yes | yes |
| `refused` | 0–50 | yes | – |
| `mapLoad` | `2`, `4`, `8`, `15`, `30`, `none`; left out when not recorded | yes | yes, once a visit |
| `isStale` | true or false | yes | – |
| `isWeekFirst` | true or false: the phone's first day open this week | yes | – |
| `firstDay` | `none`, `routes`, `trip`; only on the first day | yes | – |

A part can't be more than its whole (`searchesNone` than `searches`; in the app, `opensOffline` and `nearEmpty` than `opens`). The phone stops both at their ceiling together, so that a capped day keeps its share.

**Never sent, stored or logged:**

- a phone, install or visit ID, an account, a name, an email or a phone number, a cookie;
- a location, or whether the phone is in Metro Manila, the country, the time zone or the network. `nearEmpty` says only that the phone was more than 400 m from every Para route, anywhere in the world. That a list had routes in it is never sent;
- a route, direction, hotspot, place or area, or the filter picked;
- anything typed, or how long it was;
- the phone's model, maker, system version, screen or language;
- the time of day, or how long the app was used. Cloudflare does stamp when a note arrived ("Can a count be tied to a phone?");
- the IP address, which reaches Cloudflare's rate limiter in memory and nothing else, or the user-agent, which is read only to drop bots.

**The scrub.** ADR 0020's scrub cuts coordinates, ids and quoted words out of text. Here there is no text: the schema is the stronger form of the same rule. The Worker takes only the fields above with the values above, drops any other field, and writes none of the body as it came. Ticket 02 has a test that no field accepts a free word or a coordinate. If a field that holds words is ever proposed, it goes through `src/shared/utils/error-scrub.ts` on both sides, and ADR 0024 changes first.

## Sending it

### The app

1. **Counting.** Small numbers kept on the phone, in the app's own storage outside its backup, as the published map is (`AppModule.kt`, *(app)*), for the current day. Beside them it keeps only the unsent notes and two marks: that Para has been opened before, and which week was last counted. No list of what was opened, and no times.
2. **When the day is over,** the day's note is made and sent, even if the app isn't opened again. At the day's first open, Android's WorkManager is asked to run at a random time between 01:00 and 13:00 the next day, once there is a connection, and keeps the job if the phone is restarted. The app already has WorkManager, for its daily check of the map (Para-mobile #23), so this adds no library and no question to the commuter.
   - **Why not simply at the next open:** a phone that opens Para once and never again would never send. First-use success would then count only the people who came back, and look far better than it is.
   - **Why a random time:** sent at an open, it would tell when the phone was used, and every phone would send at the same hour. It can't always be had: a phone with no signal, or asleep, sends when it next can. From 01:00, so that a clock a few minutes fast isn't refused.
3. **The answers.**

   | Answer | The phone |
   | --- | --- |
   | 204 | Deletes the note |
   | 400, 413, 415 | Deletes it: the note itself is wrong, and sending it again can't help |
   | Anything else, or none: 429, a server's error, 403 while the stop is on, 404 after a Worker is rolled back | Keeps it, within point 4's limits. Waits at least as long as `Retry-After`, plus a random while up to an hour, and tries at most 3 times a day |

4. **Days with no signal.** The phone keeps the 7 newest unsent notes, none older than 30 days. They go one to a request, hours apart, so that they don't arrive as one phone's week.
5. **A job that is lost,** on a phone that stops background work, is asked for again at the next open, still at a random time. A phone never opened again then never sends, which pushes first-use success up.
6. **The address** is `https://para.ph/api/counts`, with a fixed user-agent, `Para-Android`. Debug builds send nothing unless pointed at staging by hand.

A note whose 204 got lost on the way is sent twice and counted twice. Telling them apart would need an ID on each note. The error is small, and is accepted.

### The website

- Kept in the page's memory. Sent with `sendBeacon` when the page is hidden or closed, and only if there is something new: at most 10 a visit, never retried. A phone hides the page each time another app is opened, so a long visit can pass 10, and what comes after isn't counted.
- A chunk of its own, loaded after the page is idle, as the error reports' sender is. Under 2 kB gzipped, outside the first load.
- Off in development, on a local server and on the old address, as error reports are, and where the browser says Global Privacy Control, and in the studio's Public map panel, which shows the page to an editor.
- One thing is stored, and only for a commuter who turns the switch off: that it is off.
- **What it can't do:** wait for a random time. So a website note reaches the Worker as the visit ends.
- **Where the definitions left a choice,** the website's counter does this (ticket 04):
  - A search still open as the page is hidden counts then, since the page may never come back. Going on with it after is not another search.
  - A search found nothing only once every source has answered and none matched. One whose files didn't load isn't said to have found nothing.
  - A trip left under 2 seconds as the page is hidden waits for the page to come back; as the page is closed, it is one closed early.
  - A trip that steps behind a place's card before its 2 seconds is one closed early, and isn't counted again as it comes back.
  - A page opened out of sight, in a tab behind, records no load time: browsers hold such a page's drawing.
  - A visit left before the page was idle and its sender fetched sends nothing. Turned on again in the same visit, it counts from nothing, and the open is still sent once.

### The Worker

`POST /api/counts` on the site's Worker, `para`, beside `/api/errors`, in the same order of checks (`workers/site/README.md`): method, host, type, same site, bots, the two limits, size, shape, write. Always 204 with no body once past them, and 204 with nothing kept if a binding is missing. What differs:

- **The host's channel** is the error reports' table (`src/shared/config/report-channel.ts`) with a production switch of its own, off until the privacy policy names usage counts. So one can go live without the other. Production is `para.ph` alone: a note to `para.para-ph-info.workers.dev` is answered 204 and dropped, since the stop below can't cover that address.
- **The day** must be real, no more than 30 days back, and not after today in Manila; the app's must be over, and the website's is today or yesterday. Else 400: a phone whose clock is wrong is left out.
- **The size:** over 1 KB is 413.
- **The limits:** `COUNT_LIMIT`, 30 a minute from one address, since many phones share one, and `COUNT_ALL_LIMIT`, 600 a minute from everyone at each Cloudflare location. The address is cut to an IPv6 /64 as for `/data/` (`callerKey`, `workers/tiles/src/rate-limit.ts`). Namespaces `1030` and `1031`, and `1032` and `1033` for Previews; none is taken today.
- **Is 600 enough?** 100,000 phones over 12 hours is about 140 a minute. It also bounds a flood, though a flood that fills it shuts good notes out too: the app tries again, the website's are lost. At most, one location kept full for a whole month is 26 million notes, about $4 past the 10 million included, if Cloudflare starts to bill for it.

**Anyone can send a note.** Nothing proves it came from a phone, as with error reports. One address at the limit could add 43,000 made-up notes a day, enough to spoil the week's numbers, though not to harm anyone. The signs are in the digest: active phones far above Play Console's, or a jump with no release. The answer is a WAF rule, "Stop usage counts", made ahead and left off. While it is on, the apps keep their notes. Checking each phone with Google's Play Integrity would stop more, but brings in a third party, which the owner ruled out.

### Can a count be tied to a phone?

- **No ID** is in a note, and none is kept for it. Two days from one phone look like two phones.
- **The week's flag** says only "first time this week". It is the same yes for everyone.
- **The time it arrives** is stamped by Analytics Engine. For the app it is usually random. For the website it is the end of the visit, and a page that fails then may send an error report in the same second. Someone with the owner's key to both could pair them, and would learn that a browser of some kind looked up so many trips: no person, place or route.
- **Small numbers are the real risk.** In the closed test there are about 12 testers, and the owner knows them. A row that says "first day, 7 trips" could be guessed at. So:
  - the digest shows a number only when it rests on at least **20 phones**, or **20 visits** for the website. First-use success needs 20 first days, and any other share 20 phones that week. Visits are the sum of the website's `opens`;
  - a share whose top is under 20 says "under 20" in place of the share, and one that leaves under 20 out says "all but under 20". Stale maps and refusals will mostly say that, which is the good answer;
  - two shares side by side (first-use success, the map's load) show the second as a percentage only when the group between them is 20 or more;
  - a share counts cases, such as phone-days, not phones, and the digest says so. First-use success alone counts phones;
  - a count of trips under 20 says "under 20" too, however many phones there were;
  - when the app's or the website's trips aren't shown, neither is their total: else one is the total less the other. Trips per phone goes with the app's;
  - a share that adds the two (closed early, empty routes near, the map's load) is about the other alone when one is held back, and says "website only" or "app only". The question about the 2 seconds counts only weeks whose share has the app in it, so a "website only" week is not one of the four, and it says when its own week is "app only";
  - each week is written once, and never corrected later: the difference would be a few phones' notes;
  - nothing is split by version in the digest. A new version's first days would be a handful of phones;
  - raw rows are read only with the owner's token, and are never copied into an issue, a chat or a file;
  - **no number from a digest comes into this repository,** totals and shares included: not in a ticket, a plan, a pull request, a commit or a release note. What is written here is the decision, such as "2 seconds stays";
  - the digest is private, and the floors hold in it all the same: a private repository can gain readers.
- **Testers are told,** in the closed test's own message, that the app sends counts and where the switch is.

## Keeping and reading it

**Storage.** Workers Analytics Engine, binding `COUNTS`: dataset `para_counts` in production, `para_counts_preview` for staging and the Previews, each made by its first write. Kept three months, then gone by itself ([limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/), read 2027-01-01). The digests stay in the private repository, so a year can still be compared.

**A row.** `index1`: the source, so that a flood on one is never sampled out of the other. The rest, by place (a new one goes at the end):

| Column | Holds | Column | Holds |
| --- | --- | --- | --- |
| `blob1` | channel | `double3` | `trips` |
| `blob2` | source | `double4` | `tripsShort` |
| `blob3` | day | `double5` | `searches` |
| `blob4` | version | `double6` | `searchesNone` |
| `blob5` | `mapLoad`, or empty | `double7` | `nearEmpty` |
| `blob6` | `firstDay`, or empty | `double8` | `refused` |
| `double1` | `opens` | `double9` | `isStale`, 0 or 1 |
| `double2` | `opensOffline` | `double10` | `isWeekFirst`, 0 or 1 |

**Where the digest lives: a private repository, `ParaOrg/para-numbers`.** The owner asked for it to be private, and this repository is public: its issues, its workflow runs, their logs, summaries and files can all be seen by others. So nothing that reads the counts runs here.

- The private repository holds **one small workflow** and the digest's issues, and nothing else. Once a day the workflow fetches the digest's script from this repository's `main`, reads Analytics Engine, and writes the issue in its own repository.
- **Why this is the simplest private way.** The job writes issues where it runs, so it needs no key from one repository to another. Its logs are as private as the issues. The owner hears of a digest as they hear of an alarm today: GitHub's email and app.
- **What it costs:** nothing. GitHub's free plan includes $12 of Actions a month for private repositories, about 2,000 minutes, and this uses about 60 ([GitHub's billing page](https://docs.github.com/en/billing/concepts/product-billing/github-actions), read 2027-01-01).
- **Not picked:** a job here that writes to a private repository (its run and logs would be public, and it needs a key that expires); an email (another secret, and last week's numbers get lost in an inbox); a page in the studio (the owner's design, and every editor could open it).

**The weekly digest.** One issue there, labelled `usage-digest`, which closes the week before's, made by the error digest's own code: its query helper and issue-keeping (`scripts/watch/error-query.mjs`, `github.mjs`, `alert-body.mjs`). It is written by the first run from **Wednesday**, Manila time, for the week that ended on Sunday. Two days let the app's notes arrive. Later ones are left out, which makes the offline and stale shares a little low. It looks like this (made-up numbers):

> **Usage digest, week of 2027-03-01**
>
> | | This week | The week before |
> | --- | --- | --- |
> | **Trips looked up** | **4,120** | 3,655 |
> | – app / website | 2,980 / 1,140 | 2,610 / 1,045 |
> | Trips closed early | 12% | 13% |
> | First-use success (a trip) | 71% (54%) | 69% (51%) |
> | Trips per active phone | 3.4 (877 phones) | 3.2 (815 phones) |
> | Searches with no result, app / website | 18% / 9% | 19% / 9% |
> | Empty routes near, per 100 opens | 9 | 10 |
> | Map within 4 s / over 8 s or not at all | 78% / 7% | 76% / 8% |
> | Offline opens | 11% | 10% |
> | Stale maps | under 20 | under 20 |
> | Phone-days refused (429) | under 20 | 1.1% |

**Example queries** (Analytics Engine has no `JOIN`, so each reads the one dataset). Trips and active phones in a week:

```sql
SELECT blob2 AS source,
  sum(double3 * _sample_interval) AS trips,
  sum(double4 * _sample_interval) AS trips_short,
  sum(double10 * _sample_interval) AS active_phones,
  sum(double1 * _sample_interval) AS opens
FROM para_counts
WHERE blob1 = 'production'
  AND blob3 IN ('2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04',
                '2027-03-05', '2027-03-06', '2027-03-07')
GROUP BY source
```

First-use success. The map's load time is the same with `blob5`, for both sources, grouped by source too:

```sql
SELECT blob6 AS first_day, sum(_sample_interval) AS phones
FROM para_counts
WHERE blob1 = 'production' AND blob2 = 'android' AND blob6 != ''
  AND blob3 IN ('2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04',
                '2027-03-05', '2027-03-06', '2027-03-07')
GROUP BY first_day
```

The `opens` of the website are its visits. The other shares, as tops and bottoms, so that the app's and the website's can be added before dividing:

```sql
SELECT blob2 AS source,
  sum(double6 * _sample_interval) AS searches_none,
  sum(double5 * _sample_interval) AS searches,
  sum(double7 * _sample_interval) AS near_empty,
  sum(double1 * _sample_interval) AS opens,
  sum(double2 * _sample_interval) AS opens_offline,
  sum(double9 * _sample_interval) AS stale_days,
  sumIf(_sample_interval, double8 > 0) AS refused_days,
  sum(_sample_interval) AS notes
FROM para_counts
WHERE blob1 = 'production'
  AND blob3 IN ('2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04',
                '2027-03-05', '2027-03-06', '2027-03-07')
GROUP BY source
```

None has been run: there is no dataset yet. Ticket 05 runs each on staging's first. A share whose bottom is 0 is the digest's to catch.

## Consent and law

Not legal advice. The lawyer who reads the policy (`.scratch/ready-for-100k/issues/06-privacy-policy-draft.md`) should read this too.

**The privacy policy.** For the owner to add, or rewrite, beside the error reports' paragraph:

> **Usage counts.** To learn whether Para is useful, the app and the website send Para a few anonymous numbers: how many times Para was opened and how many trips were looked up, how many searches found nothing, how often there was no route near you (never where you were), how long the map took to load, whether there was no signal or the map was out of date, and how often our servers were too busy to answer. The app sends them once a day and also says whether it was your first day with Para, or your first that week. The website sends them when you leave the page, so the time they arrive is the time you left. They never include your location, the routes or places you looked at, what you typed, or anything that identifies you or your phone. Your IP address is used only to stop too many being sent from one place; Para doesn't store it. They are kept for three months by Cloudflare, which hosts Para. Para keeps each week's totals, never one phone's, for longer, in a private project on GitHub. You can turn this off at any time with "Share anonymous usage counts". Because the numbers aren't linked to you, we can't find or delete yours once they are sent.

**The switch.** Designed and approved by the owner on 2027-01-01: Figma, page ["Draft: usage counts switch"](https://www.figma.com/design/MGPQFPjemLbzjNqAI5Ny4D/?node-id=5540-2707). Its words, as they were drafted here:

> **Share anonymous usage counts**
> How often Para is used and where it falls short. Never your location, your routes or what you type.

- **On from the start** (the owner, 2027-01-01). Nothing in a note identifies anyone, and with it off few would ever find it, so the numbers would describe only those few, and almost no first day at all.
- Off: counting stops at once, and the day's counts and any unsent notes are deleted. On again: counting starts from nothing. Two marks stay on the phone so that it isn't counted twice: that Para has been opened before, and which week was last counted.
- **Where:** on the website, the sheet the map's credits open in; in the app, the same place (the owner, 2027-01-01). The app's credits open no sheet today: they unfold where they stand (`MapNotes.kt`, *(app)*). Its offline work adds a Settings sheet (Para-mobile #28), which could hold the switch. The design settles that: "The design", next.
- **The app's first public release waits for the switch (owner, 2027-01-01).**
- **The design** (the owner, 2027-01-01), a grey box holding the design system's own Switch, its label and explanation, and a "Privacy policy" row:
  - On the website: under "What's new in Para" and above the credits. The sheet keeps the name "Map Data Source" for now.
  - In the app: Settings, as its last row. "Download on Wi-Fi only" gets the same grey box, so that the two match.
  - "Privacy policy" is a row with a chevron, a link of its own: a tap on it never turns the switch. A tap on the words does. The website leaves the row out until the policy has a page (launch-v1 ticket 02).
  - **Where the browser asks sites not to track** (Global Privacy Control), Para counts nothing: the switch is off, faded and can't be turned, and its explanation is "Your browser asks sites not to track you, so Para counts nothing." Only the switch fades.

**Google Play's Data safety form.** Google's words: to "collect" is "transmitting data from your app off a user's device" ([the form's help page](https://support.google.com/googleplay/android-developer/answer/10787469), read 2027-01-01). It excuses anonymous data from "sharing", not from "collecting". So, for the counts alone:

| Question | Answer |
| --- | --- |
| Does the app collect data? | Yes |
| Which types? | App activity → **App interactions** (opens, trips, how many searches). App info and performance → **Diagnostics** (load time, offline, stale map, refusals) |
| In-app search history? | No: no search is sent, only how many there were |
| Location? Device or other IDs? | No |
| Shared with others? | No. Cloudflare processes it for Para, as a service provider |
| Processed only in memory? | No, it is kept three months |
| Required, or can people choose? | Optional: Google counts opting out as a choice |
| Why? | Analytics |
| Encrypted on the way? | Yes, HTTPS |
| Can people ask for deletion? | Read the form as it stands then. It allows the answer for data deleted or made anonymous within 90 days; three months is about that, so don't claim it without checking |

Ticket 07 of the commuter app (`.scratch/commuter-app/issues/07-store-testing.md`) says "The app sends no location and has no account". Both stay true, but the form is no longer empty.

**The Data Privacy Act (RA 10173), points to check.** From [the Act's text](https://lawphil.net/statutes/repacts/ra2012/ra_10173_2012.html), read 2027-01-01. The National Privacy Commission's site refused our reader, so its rules (the IRR), its circulars and its opinions were **not** read.

1. **Is a note personal information?** Section 3(g) covers information from which a person's identity "is apparent or can be reasonably and directly ascertained by the entity holding the information". A note is meant to fall outside it. The closed test, with few testers the owner knows, is the weak spot.
2. **The IP address** passes through Cloudflare. Ask whether the Commission treats it as personal information, and so whether limiting by it is processing, even if it is never stored.
3. **An empty "routes near"** says a phone was more than 400 m from every Para route, somewhere. No note says that a phone was near one. Ask whether the empty case alone is anything.
4. **If it is processing,** which ground: consent (12(a)), or legitimate interests (12(f)), which needs them weighed against the commuter's rights, in writing. Consent would mean the switch starts off.
5. **Being told** (16(a), 16(b), and transparency in Section 11): the policy's paragraph, and a line where the switch is.
6. **Proportionate** (Section 11): each field has a decision it serves, above. One that stops serving it should go.
7. **Cloudflare as processor,** and data outside the Philippines (Sections 14 and 21): covered by Cloudflare's terms? The same question as for error reports.
8. **Registration and a data protection officer:** whether Para needs either is a question for all of Para, contributors' rides first, and these counts don't change it.

## What the owner does

Shared with error reports, so done once:

| Step | State |
| --- | --- |
| Cloudflare → Analytics Engine turned on | Done: the error reports' run of 2027-01-01 read from it |
| The privacy policy, sent and read by a lawyer | Waiting (launch-v1 ticket 02) |

Only for the counts:

1. **Make the private repository** and give it what the digest reads with. Any time before ticket 05:
   1. GitHub → ParaOrg → New repository → name `para-numbers`, **Private**, with a README.
   2. In it, Settings → Collaborators and teams: only the people who may see the numbers. In ParaOrg's Settings → Member privileges, look at "Base permissions": anything but "No permission" lets every member of ParaOrg read it.
   3. Cloudflare → My Profile → API Tokens → Create Custom Token: name "Para usage digest (read)", Account → Account Analytics → Read, the Para account only. A token of its own, so that either can be replaced alone.
   4. In `para-numbers`, Settings → Secrets and variables → Actions: `CLOUDFLARE_ANALYTICS_TOKEN` (that token) and `CLOUDFLARE_ACCOUNT_ID`.
   5. Press Watch → All activity, for the email.
   6. When ticket 05's script is on `main`, its session hands over one short workflow file. Paste it in: Add file → Create new file → `.github/workflows/usage-digest.yml`. That way no session needs access to the repository.
2. **Add the usage counts' paragraph** to the policy. Until it is published, production keeps nothing.
3. **Design the switch:** how it looks in the website's credits sheet, where "the same place" is in the app, whose credits open no sheet, and its words.
4. **Make the stop, and leave it off:** Cloudflare → `para.ph` → Security → WAF → Custom rules → "Stop usage counts", URI Path equals `/api/counts`, action Block. It covers `para.ph`, the only address production counts on. The zone's plan allows 5 rules, and error reports plan one.
5. **Answer Play's Data safety form** as above, before the first release that counts.
6. **Tell the closed test's testers.**

Shared in the code: the host table, the bounded body reader, the bot check, the limiter's key, the digest's query helper and issue-keeping. Apart: the address, the limits, the dataset, the production switch, and the schema.

## Tickets

Each ticket's `Status` line says what it waits on.

| # | Ticket | Where | Blocked by |
| --- | --- | --- | --- |
| 01 | [The decision's records](issues/01-the-decision-records.md) | Para | – |
| 02 | [The Worker's `/api/counts`](issues/02-worker-api-counts.md) | Para | – |
| 03 | [The app's counters](issues/03-app-counters.md) | Para-mobile | the switch's design, for its last step |
| 04 | [The website's counters](issues/04-website-counters.md) | Para | the switch's design |
| 05 | [The weekly digest](issues/05-weekly-digest.md) | Para, and `para-numbers` | `para-numbers` and its secrets, for the workflow |

Production counts nothing until the privacy policy names usage counts, whatever is built (02). 03 and 04 don't wait for each other. 03 is in the app's first public release, which waits for its switch: a first day can only be counted by an app that already counts. 04 should come before Coming soon lifts if it can, but isn't a need for it.

## The owner's answers

Given on 2027-01-01. All are as this plan recommended, but the third.

1. **The switch starts on,** and the policy says so.
2. **The switch goes in the map credits' sheet** on the website, and the same place in the app.
3. **The weekly digest is private.** The plan had recommended a public issue, like the error digests. How it is kept private: "Keeping and reading it".
4. **2 seconds is a trip looked up.** Looked at again after four weeks: the fourth digest that can show the share of trips closed early, with the app in it, asks the owner to.
5. **The website counts too,** the shorter list, with nothing stored on the phone but an "off".
6. **A number is shown only from 20 phones or visits up.** During the closed test the digest will mostly say "too few to show".
7. **No note says that a list of routes near had routes in it.** It would tell Para the phone was near one of its routes, and so where it was.
