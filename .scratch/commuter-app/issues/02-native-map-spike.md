# 02: Android map spike

Status: ready-for-agent (once the `para-mobile` repository exists)
Type: prototype
Who: Opus
Blocked by: the `ParaOrg/para-mobile` repository

Rewritten 2026-12-31 for ADR 0023: MapLibre Android, in place of MapLibre React Native.

## Question

Can a native Android app show Para's map as well as the web does: our tiles and style, every route from the published map, smooth on a cheap Android phone?

## What to build

- A throwaway Compose screen in `para-mobile`, with MapLibre Android in it. The library draws in an Android view, so the spike also answers how best to hold it in Compose.
- The style from `https://tiles.para.ph/styles/liberty`, and every direction's overview from `https://para.ph/data/index.v6.json` as a line layer.
- One direction lit, its full line read from its line file.
- Measured on a real cheap Android phone (the spec's open question 3): the first map drawn, how smooth panning and zooming are, and memory. An emulator's numbers don't count.

## Acceptance checks

- Screenshots and the numbers, under Comments.
- An answer: is MapLibre Android good enough, or what would be needed.
- What the website's map does that the native library can't, or does differently (style expressions, patterns, symbol placement). It feeds 05.

## Comments
