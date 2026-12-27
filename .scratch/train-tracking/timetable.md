# Train timetable, first draft

Checked 2026-12-26. The numbers and their sources are in [timetable-draft.json](timetable-draft.json). The app does not read it.

Every value carries how sure it is:

- `official`: the operator's own page.
- `worked-out`: computed from the operator's numbers.
- `unconfirmed`: guides only, or two sources disagree. Not shown to commuters.

| Line | First and last trains | A train every | Ride time |
| --- | --- | --- | --- |
| LRT-1 | Official for the two ends; worked out between them | Unconfirmed: no official figure found | Worked out from LRMC's 91-minute round trip (2024) |
| LRT-2 | Closing times official for every station; first trains worked out | Official: 12 to 15 min, posted by LRTA each day | Unconfirmed: LRTA says about 40 min, its closing times are 26 min apart |
| MRT-3 | Official for every station | Official, by hour and day | Worked out from the official opening times |

## What it allows

- "Every 12 to 15 min", "To Recto: be inside by 9:07 PM", "about 25 min", each with "From the operator's schedule, checked Dec 26. Not live."
- No countdown and no "next train at 5:42": no operator found publishes when each train arrives.
- **Trains drawn moving along the line** need departure times, so this draft is not enough for them.

## Oddities in the sources

- MRT-3's page has a few last-train minutes out of order (weekday Santolan 11:35 PM between Ortigas 11:26 and Cubao 11:33). The draft uses its entrance closing times instead.
- Two weekend closing times to Taft (Shaw Boulevard 9:38 PM, Buendia 9:45 PM) are earlier than the station before. Kept as published: early is safe.
- MRT-3's Saturday rows say 5:01 AM and 7:01 AM where only 5:01 PM and 7:01 PM fit. The draft reads them as PM.

## Before the app uses it

1. LRT-1's wait: ask LRMC, or count trains at one station for an hour at rush hour and an hour at midday.
2. One timed ride end to end on LRT-1 and on LRT-2.
3. Someone to update it: special days (Holy Week, Christmas, storms) and LRTA's daily figure.
