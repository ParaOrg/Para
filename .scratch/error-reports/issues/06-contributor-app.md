# 06: Reports from the commuter app's Record tab (after launch)

Status: needs-info (owner, after launch: should the Record tab report errors, and is the commuter app still React Native with Expo, ADR 0008?)
Type: task
Who: Opus
Blocked by: 03; the commuter app's Record tab being planned
Launch: not needed. After launch

## What changed

Written 2026-12-16 as "the contributor app's reports". On 2026-12-22 the owner took the contributor page and the Android app (ADR 0006) off production for launch, their code kept, and said the contributor flow returns inside the commuter app, with its account, as the Record tab. So there is no contributor page or contributor app to report from at launch, and this ticket waits for the Record tab. It is kept, not deleted, because the question it asks comes back with it.

## The questions for the owner

1. Should the Record tab report errors? Recommended: yes, under the same promise (`../spec.md`, "The promise"). The privacy paragraph says "the app", so it covers it as written.
2. Which app carries it? The commuter app is planned as React Native with Expo (ADR 0008, `.scratch/commuter-app/spec.md`); the contributor app was a Capacitor shell around the web page (ADR 0006). The answer decides the shape below.

## The likely shape, by answer

- **A web page in a native shell** (Capacitor, as the contributor app was): served on the phone from `https://localhost`, so a report is a cross-site request to `https://para.ph/api/errors`, which ticket 02 refuses on purpose (`Sec-Fetch-Site`). The Worker would accept a cross-site report only when `Origin` is exactly `https://localhost` and the user-agent is Android's WebView (`; wv)`). A `text/plain` beacon needs no preflight, so there is no CORS to answer. The page gains its own name in 02's schema.
- **React Native:** no `window` listeners and no `sendBeacon`. Its own small reporter, with the same note, the same scrub (`src/shared/utils/error-scrub.ts` is pure and can be shared) and a `fetch` to `https://para.ph/api/errors`; the Worker needs a rule for a request with no `Sec-Fetch-Site` and no browser user-agent that is not just "anyone with curl", which is the hard part to decide then.
- Either way, native crashes (a foreground service such as `RideService`) are not seen by any of this. Google Play's own crash reports cover those once the app is on Play.

## Before it's ready

The owner answers both questions once the Record tab is planned. Then this becomes `ready-for-agent`, with `Blocked by:` the Record tab's own tickets.

## Comments

**2026-12-31.** Question 2 is answered: the commuter app is native, Jetpack Compose and SwiftUI on a shared Kotlin core, not React Native ([ADR 0023](../../../docs/adr/0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md)). Its reporter would be Kotlin, with the scrub ported, and the hard part named under React Native is the same: a request with no `Sec-Fetch-Site` and no browser user-agent. Question 1 still waits on the Record tab.
