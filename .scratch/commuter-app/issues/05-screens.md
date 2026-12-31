# 05: Android: the commuter screens

Status: needs-info (waits on 04, and the owner: which Figma frames are the app's)
Type: task
Who: Opus, from the owner's design
Blocked by: 04

Rewritten 2026-12-31 for ADR 0023: Jetpack Compose, in place of React Native.

## What to build

The first version's screens, in Jetpack Compose, from the owner's Figma: the routes near you, the route and hintuan cards, and the trip card with its timeline and fares. The rules come from the shared core (03); only the drawing is new here. Before building, list what Figma doesn't cover for a phone app (back gestures, the location permission, larger text) and ask the owner in one batch.

The colours, type and spacing come from `design-tokens/`, made from this repository's `src/design-system/foundation/tokens.css` and the map's colours. A check in `para-mobile` fails when its copy is out of date.

## Acceptance checks

- Side by side with the website on the same routes, the facts are the same: names, hintuans, order, distance and fare.
- The owner signs off each screen against Figma.
- TalkBack reads every card and control. Touch targets are as the owner's Figma draws them. Nothing is cut off at the phone's largest text size.
- What the map shows can also be read as text.

## Comments
