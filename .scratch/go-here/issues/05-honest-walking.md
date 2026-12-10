# 05: Honest walking

Status: logic ready-for-agent; the dashed line, the card's lines and the button wait for the owner's design ("Owner designs first" 3 and 4)
Type: task

Footbridges' ticket 04 (the walk hint) is folded in here.

## What to build

**Logic, now** (pure functions in `routes/model/`):
- **The walks' words.** "about N m in a straight line", rounded to 10 m (as `walkToLandmark`).
- **The maps link.** For a walk's two ends: Android's `geo:` link, iPhone's `maps://`, openstreetmap.org's directions on a computer. No Google (question 4).
- **The footbridge hint.** Does the straight walk cross a major road (trunk, primary, secondary)? If so, the nearest footbridge over that road within about 300 m, on which side, and whether it has an elevator. The major roads come with the footbridge file or a sibling, simplified and near hintuans; measure the size first, out of the opening code.

**Once designed:**
- the dashed straight walk on the map;
- the walk lines and the hint on the trip card;
- "Open in your maps app".

## Acceptance checks

- **Unit checks:**
  - the words;
  - the link for each platform;
  - the hint: a walk that crosses and one that doesn't, a footbridge on either side, none within reach, two roads crossed.
- **Later, with the design:** stories and a phone-test check; CI green.

## Comments

2026-12-10: two of the three logic parts are built. `walkInWords` (`routes/model/walk-words.ts`) says a walk, and `mapsAppLink` with `mapsPlatformOf` (`routes/model/maps-app-link.ts`) hands it to the phone's maps app, each with unit checks. Android's `geo:` link names only the end, so the app routes from where the commuter is. The footbridge hint is not built. It needs the major roads (trunk, primary, secondary) as data beside `footbridges.v1.json`, which the repo doesn't have yet, and the ticket says to measure its size before it goes near the opening code. That is a build step in `scripts/landmarks/build.sh` and its own change.
