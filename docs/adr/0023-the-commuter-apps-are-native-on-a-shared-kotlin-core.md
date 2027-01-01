---
status: accepted
date: 2026-12-31
---

# The commuter apps in the stores are native, on one shared Kotlin core

Supersedes [ADR 0008](0008-the-commuter-app-is-react-native-expo.md), and settles the question its amendment and [ADR 0019](0019-the-contributor-page-and-app-are-off-for-launch.md) left open: which app grows into the one in the stores. On 2026-12-31 the owner chose fully native apps on both phones, and approved writing their shared logic in Kotlin Multiplatform ("yes go with kotlin multiplatform"). The plan is `.scratch/commuter-app/spec.md`.

## Decision

- **The screens are native.** Jetpack Compose on Android, SwiftUI on iPhone. Android comes first.
- **The logic is written once, in Kotlin Multiplatform (KMP),** and both apps use it: the route rules, fares, the timeline, and reading and caching the published map.
- **The map is MapLibre's own library on each phone:** MapLibre Android and MapLibre iOS. They read the same style and tiles as the website.
- **The apps live in a repository of their own, `ParaOrg/para-mobile`:** `shared/` (the KMP core, with `commonMain` and `commonTest`), `androidApp/`, `iosApp/`, `design-tokens/` and `parity-fixtures/`. The website, the studio and the publish stay in this repository.
- **The apps read only the published map and the tiles, from `para.ph` and `tiles.para.ph`.** They never read the database ([ADR 0001](0001-commuters-read-a-published-file.md)), and a commuter's location stays on the phone ([ADR 0004](0004-location-leaves-the-phone-only-by-choice.md)).
- **The first version has** the map, the routes near you, the route and hintuan cards, "Where am I", and the map offline. A route opened from its card shows its trip: the timeline and the fare.
- **Record stays on the website for now,** at `/contribute/`, open and unlisted (ADR 0019). One app with three tabs (ADR 0008's amendment) stays the goal. This is the app Record and Account would come to, and when they do is a decision of its own.

## Why

- **Native on both phones was the owner's call.** The rest follows from it.
- **KMP keeps the logic in two languages, not three.** The website's stays in TypeScript. Without a shared core, the same rules would be written again in Kotlin and again in Swift, and every change to a fare or to where a jeep stops would be made three times.
- **Android first suits KMP.** The core is ordinary Kotlin to the Android app, and the iPhone app gets a core already used in the first one.

## Options not picked

- **A Capacitor wrapper of the website** (ADR 0008's fallback). The least work, but a web map in a web view, and the riskiest with Apple under guideline 4.2 ("a repackaged website").
- **React Native with Expo** (ADR 0008's choice). It would share the TypeScript as it is, but the owner wants the apps fully native, and its screens would be written in React, not in Compose and SwiftUI.
- **Separate Kotlin and Swift apps with nothing shared.** Native, but three copies of the logic to keep in agreement.
- **A core in Rust, shared through UniFFI.** One core for both apps, but a third language for the project and a harder build on each phone.
- **Compose Multiplatform for the iPhone's screens too.** One set of screens, but the iPhone app would not be SwiftUI.

## Consequences

- **The published map's formats are now a contract,** [docs/published-map-contract.md](../published-map-contract.md). An app in a store keeps running for months on phones that never update. So the addresses are fixed, each file says its schema number, a change within a number only adds, and an older shape is kept for as long as a store version still reads it, not only the month the website needs. The apps ask with the ETag they hold, so an unchanged file costs almost nothing.
- **The core is a second copy of the rules, so it is held to the first by golden parity cases.** This repository exports inputs with the answers its own code gives, and `para-mobile` keeps them in `parity-fixtures/` and runs its core against them. A change to a rule here is not finished for the apps until the cases are exported again and the Kotlin core gives the same answers. The website's TypeScript is the reference.
- **The apps no longer get a new rule for free.** [ADR 0009](0009-attached-starts-and-ends.md) and [ADR 0015](0015-a-place-can-have-many-terminals.md) say the commuter app gets their changes from the same code. It does not: each is ported, and the parity cases say when it is right.
- **Fares are published as data** (amended 2027-01-01; the owner approved it with the offline plan). When this was written they were only in the code, so a new fare would have reached the apps with a store release, which a phone may take weeks to install. `/data/fares.v1.json` now carries them beside the map, and a phone has a new fare at its next daily check. The website still prices from its own tables (`src/features/routes/model/fares.ts`, `rail-fares.ts`): the file is written from them, and a check holds the two equal. Reading the file instead would have cost a commuter's page a request and a wait before its first fare, and gained nothing, since a new fare reaches the website with a deploy either way.
- **`routes/model/`, `geo/` and `published/` stay free of React, MapLibre and browser globals,** as ADR 0008 asked, and lint still holds them to it (`eslint.config.js`). The parity cases are made by running them in Node, and plain functions are what can be ported.
- **New commuter logic still goes into those folders, never into a component,** so there is one place to port from.
- **Design tokens and screens come from the owner's Figma,** as the website's do. `design-tokens/` in `para-mobile` mirrors `src/design-system/foundation/tokens.css`.
- **The new tools live in `para-mobile`:** Kotlin, Gradle, Compose, SwiftUI and the MapLibre libraries. The website's bundle and `package.json` do not change.
- **iPhone builds need a Mac** (Xcode), on a person's desk or on CI. Android's do not.
- The contributor's Capacitor app stays shelved, its code kept (ADR 0006, ADR 0019).

## Amendment, 2027-01-01

"The apps read only the published map and the tiles" stays true of what they read. They will also send one
thing: a small anonymous note of the day's usage counts, once the day is over, to `para.ph`
([ADR 0024](0024-apps-and-pages-send-anonymous-daily-usage-counts.md)). It carries no location, route, place,
typed word or phone ID, and a commuter can turn it off. Android's comes first
(`.scratch/kpi/issues/03-app-counters.md`); the iPhone app's follows it.
