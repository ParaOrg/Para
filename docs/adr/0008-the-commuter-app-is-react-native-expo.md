---
status: superseded
date: 2026-10-28
---

# The commuter app in the stores is React Native (Expo)

> Superseded 2026-12-31 by [ADR 0023](0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md): the commuter apps are fully native, Jetpack Compose on Android and SwiftUI on iPhone, on one shared Kotlin core, in a repository of their own. See [the amendment](#amendment-2026-12-31). The rest is kept as the record of the first choice.

On 2026-10-28 the owner asked for the commuter side in the App Store and on Google Play, aiming for December 2026, and chose React Native over Flutter ("I think it's okay for React Native"). The plan is `.scratch/commuter-app/spec.md`.

The commuter app is a React Native app built with Expo, with MapLibre React Native for the map. It shares the route rules, fares, timeline and the published map's reader with the website (`src/features/routes/model/`, `geo/`, `published/`), and rebuilds only the screens.

## Consequences

- `routes/model/`, `geo/` and `published/` stay free of React, MapLibre and browser globals; a check enforces it (`.scratch/commuter-app/issues/03`). New logic goes there, not into components.
- The app reads the same published map and tiles as the website, from addresses that do not change: the custom domain lands before the first store release, and the published map keeps its older shapes for as long as a store version reads them.
- Commuters still never reach the database (ADR 0001), and the app's location stays on the phone (ADR 0004).
- The contributor app stays a Capacitor Android app (ADR 0006); the studio and the website stay on the web.
- Expo, React Native and MapLibre React Native are new dependencies, approved by the owner with this choice; they live in the app's own folder and never reach the web bundle.
- A Capacitor wrapper of the web app stays the fallback if the native app cannot meet a store date (`.scratch/commuter-app/issues/09`).

## Amendment, 2026-12-17 (accepted by the owner, 2026-12-18)

On 2026-12-17 the owner described Para as one app with three tabs: "the app now has commuter map, record (which is the contribute), then account", and opened accounts to everyone. What is built so far is web only:

- **Both web pages draw the same three tabs** (CONTEXT.md, App tabs): Map, Record and Account. The public map links to the contributor page for Record and Account and still carries no contributor code and no database client (ADR 0001, ADR 0004; `scripts/checks/check-build.mjs`).
- **The Android app (ADR 0006) draws Record and Account only.** It carries the contributor page alone, so it has no Map tab yet; nor has the site where it shows Coming soon. Carrying the public map inside the app is a ticket of its own (`.scratch/commuter-accounts/issues/01-android-map-tab.md`).

The owner accepted it on 2026-12-18: **one app in the stores, with three tabs** (Map, Record, Account), in place of this record's two apps, a commuter app and a separate contributor app. What follows from it:

- The app in the stores is the one with the three tabs. Which app grows into it is still open: the Capacitor app carrying the public map (this record's fallback, `.scratch/commuter-app/issues/09`, with its App Store risk under guideline 4.2; the first step is `.scratch/commuter-accounts/issues/01-android-map-tab.md`), or the React Native app growing Record and Account, which means the recorder and its foreground service rebuilt in React Native (ADR 0006 rejected that rewrite).
- Until that is settled, the Android app keeps Map hidden (the owner, 2026-12-18), and the consequences above about shared code still hold: `routes/model/`, `geo/` and `published/` stay free of React, MapLibre and browser globals, whichever app reads them.

## Amendment, 2026-12-31: superseded

The owner chose fully native apps, with their logic in Kotlin Multiplatform ([ADR 0023](0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md)).

- **Replaced:** React Native, Expo and MapLibre React Native; the app's own folder in this repository; importing the TypeScript core as it is; and the Capacitor wrapper as the fallback.
- **The question left open on 2026-12-18 is settled.** The app that grows into the one in the stores is the native one, not the Capacitor app and not a React Native one. Record stays on the website for now.
- **Still true:** commuters never reach the database, the app's location stays on the phone, the addresses the app reads do not change, the older shapes are kept while a store version reads them, and `routes/model/`, `geo/` and `published/` stay free of React, MapLibre and browser globals.
