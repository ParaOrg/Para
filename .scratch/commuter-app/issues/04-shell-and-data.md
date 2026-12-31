# 04: Android: the app shell and the published map

Status: needs-info (waits on 02 and 03, and the owner: the app ID)
Type: task
Who: Opus
Blocked by: 02, 03; the app ID (10, step 2)

Rewritten 2026-12-31 for ADR 0023: Jetpack Compose on the shared core, in place of Expo.

## What to build

- `androidApp/` in `para-mobile`: a Jetpack Compose app with its name, icon and splash (the owner's), the app ID the owner picks on ticket 10, and a signed bundle (`.aab`) built on CI. No signing key in the repository.
- The published map through the shared core, with its loading, error, empty and "not refreshed" states, and the map from 02 drawing every route.
- "Where am I": the phone's own location, asked for when the commuter taps, only while the app is open. It is never sent anywhere or stored (ADR 0004).
- The map refreshed as the website's is: asked again when the app opens, with the kept copy drawn at once.
- When the published map is a shape the app doesn't know, a message to update from the store. The words are the owner's.

## Acceptance checks

- On a real phone: the map, every route, and the commuter's own dot. In airplane mode, after one open online, the last map shows, not an error.
- With location refused, everything but the dot works.
- The app asks only `para.ph` and `tiles.para.ph`. The traffic of one session is captured and listed under Comments.

## Comments
