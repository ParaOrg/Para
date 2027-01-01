# 07: Google's closed test and TestFlight

Status: needs-info (waits on 01, 04 and 10; the iPhone half on 11)
Type: task
Who: Owner; the hub
Blocked by: 01, 04, 10 (Android); 11 (iPhone)

## What to do

Android first:

- Google Play: a closed testing track, after ticket 10's first upload. With a personal account, 12 testers opted in for 14 days in a row before production access. The clock can start on a build from 04.
- The store listing: description, screenshots (the owner's), the data-safety form. The app sends no location and has no account.

iPhone, once 11 is done:

- TestFlight for the owner and testers.
- The App Store listing and its privacy form.

## Comments

- 2027-01-01, kpi 01: the data-safety form is no longer empty once the app sends its daily usage counts ([ADR 0024](../../../docs/adr/0024-apps-and-pages-send-anonymous-daily-usage-counts.md)). "The app sends no location and has no account" stays true, but Google calls any data sent off the phone "collected", anonymous or not. The answers, question by question, are in [the usage counts' spec](../../kpi/spec.md), "Google Play's Data safety form". Answer it before the first release that counts, and tell the closed test's testers.
