---
status: accepted
date: 2026-12-22
---

# The contributor page and the Android app are off for launch, their code kept

> Amended 2026-12-31 by [ADR 0023](0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md): the app that grows into the one in the stores is the native commuter app. Record stays on the website for now.

Amends [ADR 0006](0006-the-contributor-app-is-a-capacitor-android-app.md) and
[ADR 0008](0008-the-commuter-app-is-react-native-expo.md). Launch v1 puts the public map and the studio
on show at `para.ph` (`.scratch/launch-v1/spec.md`). On 2026-12-21 the owner shelved the contributor
Android app and asked that `/contribute/` go, with recording to come back in the commuter app. On
2026-12-22 the owner chose how: take the contributor page and the Android app off now, and keep their
code. Recording comes back later as the Record tab of the commuter app, with its account, so Para is
one app. The studio stays an app of its own.

**Amended on 2026-12-22 (below): the web page stays open, unlisted. Only the Android app is off.**

## Decision

- **The contributor page is off on the production site.** The site Worker answers `/contribute/` and
  every address under it with a 302 to `/` (`workers/site/src/contributor-page-off.ts`). It is a 302,
  not a 301, because a browser keeps a 301 for good and the address will hold Record again.
- **`/contribute/sw.js` stays, as the page's retiring worker** (`retiring-contribute-worker.ts`, made
  for the old address). A phone that kept the page removes its offline copy once no recording is open,
  and its reload lands on the map.
- **Staging, every Preview and a local server keep the page.** The switch is the request's host, the
  way Coming soon is decided (`workers/site/src/hosts.ts`), not a build flag. So the code keeps
  building, its browser suites keep running on CI, and it does not rot.
- **Nothing on the public map links to the page where it is off.** The map draws no App tabs there
  (`src/app/public-map/contributor-page-hosts.ts`), since Record and Account are the page's screens.
  It stands alone, as in the studio's Public map panel.
- **The Android app is not built on its own.** `contributor-app.yml` runs only when started by hand.
  `android/`, `capacitor.config.ts` and `vite.apk.config.ts` stay. Version 0.6.0 is not published.
- **Nothing is deleted.** The recorder, saving offline, the upload, consent and the account stay in
  `features/contribute/` and `app/contribute/`, for Record to reuse.

## Consequences

- ADR 0006's app is shelved, not replaced. Its signing key and its secret must still be kept: a later
  release under a new key would make testers uninstall.
- ADR 0008's amendment (one app with three tabs) stands as the goal. Until Record returns, the public
  map on the production site has no tabs, and which app grows into the one in the stores is still open.
- **Two known costs, until Record returns:**
  - **A ride saved but not yet sent stays unsent.** The page lets the retiring worker take over as soon
    as no recording is open, and a saved ride counts as closed (`hasOpenRecording` in
    `features/contribute/storage/open-recording.ts` looks only for `status !== 'saved'`). The reload is
    redirected before the upload can retry, so the ride stays in that phone's IndexedDB on `para.ph`,
    unsent, until Record returns and reads that store. The retiring worker clears Cache Storage alone,
    never IndexedDB, as at the old address (D4, `.scratch/para-ph-domain/README.md`).
  - **A signed-in contributor can't reach Account on production,** so can't sign out there, or delete
    their contributions from History. Until Record returns, a deletion is asked for by writing to Para,
    and the privacy page says how (`.scratch/launch-v1/spec.md`, item 3).
- An old `www.para-commute.org/contribute/` link is sent to `para.ph/contribute/` first, then to the
  map: two hops, no loop. The old address's own rules are unchanged.
- A contributor's email-change link that lands on the map (`type=email_change`) is no longer sent on to
  `/contribute/` where the page is off: the Worker's 302 keeps the fragment, so it would loop. The map
  clears the address and stays (`src/app/public-map/auth-forward.ts`).
- To bring the page back, take `contributorPageOffResponse` out of `workers/site/src/index.ts` and the
  host check out of `contributor-page-hosts.ts`.

## Amendment, 2026-12-22: the contributor page stays open, unlisted

The owner chose to keep `/contribute/` open on the production site until Record and Account are inside
the commuter app. Switching it off would leave rides not yet sent stuck on contributors' phones, and
contributors could not manage or delete their account. The switch was taken out before any release, so
no phone on the production site met it.

- **This replaces the Decision's first four points and the two known costs.** `/contribute/` and its own
  offline worker are served on `para.ph` as on any host; there is no redirect and no retiring worker
  there. The old address keeps its own rules.
- **Unlisted:** nothing on the public map links to the page, and it keeps `noindex`. The map draws no
  App tabs on production (`src/app/public-map/app-tabs-hosts.ts`); staging, every Preview and a local
  server have them. The studio's "This account isn't an editor" screen, behind Cloudflare Access, does
  link to it.
- **This also replaces the last three points under Consequences.** An old
  `www.para-commute.org/contribute/` link ends on `para.ph/contribute/`. The map sends an email-change
  link on to `/contribute/` (`src/app/public-map/auth-forward.ts`). There is no page to bring back.
- **The Android app stays off,** and nothing is deleted.
