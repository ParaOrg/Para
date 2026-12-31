# The commuter apps in the stores

Written 2026-10-28 for React Native. **Rewritten 2026-12-31:** the owner chose fully native apps on both phones, on one shared Kotlin core, Android first ([ADR 0023](../../docs/adr/0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md), which supersedes ADR 0008). The React Native plan is in this file's git history.

## Scope

- **In the first version:** the map, the routes near you, the route and hintuan cards with the trip a route opens (its timeline and fare), "Where am I", and the map offline.
- **Out:**
  - Record and Account. They stay on the website for now (`/contribute/`).
  - The studio, which stays on the web.
  - The website, which stays as it is.
  - Anything that asks the database. The apps read only the published map and the tiles (ADR 0001), and location stays on the phone (ADR 0004).

## The stack

| Part | Android (first) | iPhone (after) |
| --- | --- | --- |
| Screens | Jetpack Compose | SwiftUI |
| Map | MapLibre Android | MapLibre iOS |
| Logic | The shared core, in Kotlin Multiplatform | The same core, as a framework |

The apps live in a repository of their own, `ParaOrg/para-mobile`:

| Folder | What it holds |
| --- | --- |
| `shared/` | The core: `commonMain` (route rules, fares, timeline, reading and caching the published map) and `commonTest` |
| `androidApp/` | The Android app |
| `iosApp/` | The iPhone app |
| `design-tokens/` | The colours, type and spacing, from this repository's `src/design-system/foundation/tokens.css` |
| `parity-fixtures/` | The golden cases exported from this repository |

ADR 0023 says why this stack, and what was not picked.

## What is ported, and what is drawn again

- **Ported to Kotlin, once:** what the first version uses of `src/features/routes/model/`, `geo/` and `published/`. They are plain functions with no React, no MapLibre and no browser, and lint keeps them so.
- **Drawn again, on each phone:** the map's layers, the cards and the sheets, from the owner's Figma.
- **Held together by parity cases.** This repository exports inputs with the answers its own code gives. The Kotlin core must give the same ones. When the two differ, the TypeScript is right.
- **The rule from now on:** new commuter logic goes into `routes/model/`, `geo/` or `published/`, never into a component. That is what gets ported.

## Addresses the apps depend on

An app in a store keeps running for months on phones that never update. What the apps may rely on is [the published map's contract](../../docs/published-map-contract.md): fixed addresses on `para.ph` and `tiles.para.ph`, a shape number in every file, changes that only add, and older shapes kept while a store version reads them.

The move to `para.ph` is done, so nothing about addresses holds up a first release.

## Design

The owner owns it. Screens follow the owner's Figma. Where Figma doesn't cover something (Android's back gesture, a permission screen, a phone's own font size), the question goes to the owner in a batch. Nobody makes up a look.

## Store paperwork (the slow part)

- **Apple:** $99 a year. **Google Play:** $25 once.
- **Organisation or personal account:**
  - As an organisation, "Para" is the publisher. Both stores ask for a D-U-N-S number, a free business ID that can take days to weeks.
  - As a personal account, the owner's name is the seller. Google then also needs a **closed test with 12 testers for 14 days in a row** before the app can be public. That rule is for personal accounts made after November 2023; check Google's own page when the account is opened.
- **Both stores need:** a privacy policy, the data-safety and privacy forms (location is used on the phone only; ADR 0004), icons, screenshots and a short description.

## Order

There is no store date now: the December 2026 one went with the React Native plan.

1. **Side by side:** the map spike (02) and the core (03). Neither needs the other. The parity cases the core is held to are exported (13).
2. **Android:** the shell and the published map (04), the screens (05), offline (06).
3. **Google Play:** the closed test (07), then submit (08). With a personal account the 14 days are the longest wait, so the test can start on a build from 04, before the screens are finished.
4. **iPhone:** the shell and the map (11), then the screens and offline (12), then TestFlight and the App Store (07, 08).

## Open questions for the owner

1. Is Para a registered organisation, so it has a D-U-N-S number or can ask for one? (01)
2. The app ID, which can never change after the first upload. Ticket 10 recommends `ph.para.app`.
3. Which phones must it run well on (the cheapest Android the owner's commuters use)? It decides the oldest Android version supported, and what 02 measures on.

## Tickets

| # | Ticket | Who | Blocked by |
| --- | --- | --- | --- |
| 01 | [Store accounts and paperwork](issues/01-store-accounts.md) | Owner | – |
| 02 | [Android map spike](issues/02-native-map-spike.md) | Opus | the `para-mobile` repository |
| 03 | [The shared Kotlin core](issues/03-shared-core.md) | Opus | the `para-mobile` repository |
| 04 | [Android: the app shell and the published map](issues/04-shell-and-data.md) | Opus | 02, 03, the app ID (10, step 2) |
| 05 | [Android: the commuter screens](issues/05-screens.md) | Opus, from the owner's design | 04 |
| 06 | [Android: the map offline](issues/06-offline.md) | Opus | 04 |
| 07 | [Google's closed test and TestFlight](issues/07-store-testing.md) | Owner, hub | 01, 04, 10 (Android); 11 (iPhone) |
| 08 | [Submit](issues/08-submit.md) | Owner, hub | 05, 06, 07 (Android); 12 (iPhone) |
| 09 | [The 1 December checkpoint](issues/09-december-checkpoint.md) | – | Closed |
| 10 | [Google Play: account, app ID, first upload](issues/10-google-play-account-and-first-upload.md) | Owner | – for the account and the app ID; 04 for the first upload |
| 11 | [iPhone: the app shell and the map](issues/11-iphone-shell-and-map.md) | Opus | 04; 01 for a real iPhone |
| 12 | [iPhone: the screens and offline](issues/12-iphone-screens-and-offline.md) | Opus, from the owner's design | 05, 06, 11 |
| 13 | [The parity cases, exported from this repository](issues/13-parity-cases.md) | Opus | – |
