---
status: accepted
date: 2027-01-01
---

# Apps and pages send anonymous daily usage counts

Nothing tells the owner whether Para helps a commuter: whether trips get looked up, whether a first use finds anything, where search or the routes near come back empty. On 2027-01-01 the owner chose to measure it Para's own way, as [ADR 0020](0020-pages-send-anonymous-error-reports.md) does for errors, with no PostHog and no other third party. The owner approved the plan the same day, with one change: the weekly summary is private. The numbers, the fields and the owner's answers are in `.scratch/kpi/spec.md`, and so is what is built so far.

It amends [ADR 0001](0001-commuters-read-a-published-file.md) and [ADR 0023](0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md): the public map and the apps send one more thing. [ADR 0004](0004-location-leaves-the-phone-only-by-choice.md) gets a note too: what the public map sends grows by one thing, and a location still isn't in it. A count can say that no Para route was within 400 m, never where that was, and never that one was.

## The options

- **A. PostHog**, or another analytics service. Charts ready-made, but one more company holding data about commuters, its library in the app and the page, and an identifier for each phone unless it is turned off.
- **B. Google Play Console only.** No code. It gives installs, losses, retention, ratings, crashes and freezes, but not what happens inside Para, and nothing about the website.
- **C. Para's own counts** (chosen). A small note to Para's own Worker, with Play Console for what it already gives. More code of Para's to keep, and some questions it can never answer, such as what one phone did from one week to the next.

## Decision

- **The Android app adds up a day's use on the phone and sends one small note about it**, after the day is over in Manila, to `POST /api/counts` on the site's Worker, `para`. The public map has no safe later moment, so it sends its counts as the page is left. The iPhone app follows the Android app.
- **The notes are kept in Workers Analytics Engine for three months**, in `para_counts`; staging's and the Previews' in `para_counts_preview`.
- **A note carries only** a shape number, which of Para's surfaces sent it, the day, the app's version, and counts and coarse answers from fixed lists: opens, trips looked up, searches and how many found nothing, how many times no route was near, how long the map took in six sizes, opens with no signal, whether the map was over 14 days unchecked, and, from the app, how often Para's servers refused the phone, and whether this was its first day, or its first of the week.
- **A note never carries** a phone or install ID, an account, a location, a route, direction or place, anything typed, the phone's model, system or language, the time of day, the country, or a cookie. The IP address reaches Cloudflare's rate limiter in memory only, as in ADR 0020, and is never written or logged.
- **No field can hold words.** Every one is a number with a ceiling, a date, a version or a value from a fixed list, and the Worker writes nothing else. So there is nothing for ADR 0020's scrub to cut. A field that could hold words would need that scrub, on the phone and in the Worker, and a change to this record.
- **Weekly phones are counted without an ID:** the phone itself says "this is my first day this week". Adding those up gives the phones active that week, and nothing links one day's note to another's.
- **A commuter can turn it off**, with a switch, "Share anonymous usage counts". Off, nothing is counted, and what waits on the phone is deleted. It is on from the start, and the privacy policy says so.
- **The owner reads it in a private weekly digest**, an issue in a private GitHub repository. This repository is public, and so are its workflow runs and their logs, so neither the digest nor the job that reads the counts runs here. The code is here; only the numbers are not. It shows a number only when it rests on 20 or more phones, or 20 visits for the website, and says "under 20" where the trips, or a share's own count, are fewer.

## Consequences

- **The privacy policy must say so first.** As with error reports, production keeps nothing until the policy names usage counts, by a switch of its own in the code. A phone's note is then answered 204 and dropped.
- **Google Play's Data safety form must declare it** (App interactions and Diagnostics), anonymous or not: Google calls any data sent off the phone "collected".
- **The apps' rule changes** from "reads only the published map and the tiles" to that, plus this note.
- **A stored note is still one phone's day.** With few phones, and someone who knows them, a row could be guessed at. So the fields are few and coarse, unusual counts are capped, and no small number is shown, even in the private digest.
- **The website's note is weaker than the app's in one way:** it arrives as the page is left, so the time Cloudflare stamps on it is the time of the visit. The app's usually arrives at a random time the next day.
- **The counts miss people:** whoever turned it off, whoever uninstalled the same day, whoever had no signal for weeks, and phones that stop background work. So first-use success shows a direction, not a true share. They show a direction and a share, not a census.
- **Anyone can send a note,** so a number can be forged. The ceilings and the rate limits bound it, as in ADR 0020. A WAF rule on `para.ph`, "Stop usage counts", ends it, and production counts on no other address. The apps keep their notes while it is on.
- **An app in a store sends its shape for months.** A change to the note only adds, or takes a new shape number, and the Worker keeps reading the old one for as long as a store version sends it.
- **The cost stays inside Workers Paid** at launch traffic: 10,000 phones a day is about 300,000 requests a month, 3% of what is included.
