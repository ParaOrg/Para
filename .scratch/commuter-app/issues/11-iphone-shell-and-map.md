# 11: iPhone: the app shell and the map

Status: needs-info (waits on 04, and the owner: an Apple developer account and a Mac to build on)
Type: task
Who: Opus
Blocked by: 04; 01 for a build on a real iPhone

## What to build

- `iosApp/` in `para-mobile`: a SwiftUI app using the shared core as a framework, with its name, icon and splash (the owner's).
- MapLibre iOS with the same style and every route, as 02 and 04 did on Android, and measured the same way on a real iPhone.
- The published map with the same states, and "Where am I" only while the app is open (ADR 0004).
- The parity cases run on the iOS target, in CI. This needs a macOS runner; say what it costs before turning it on.

## Acceptance checks

- On a real iPhone: the map, every route, and the commuter's own dot. In airplane mode, the last map.
- No rule is written in Swift that the core already has.

## Comments
