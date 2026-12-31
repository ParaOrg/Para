# 10: Put Para on Google Play: account, app ID, first upload

Status: ready-for-human
Type: task
Who: Owner
Blocked by: –

Ticket 01 covers the store accounts in general. This one is the Google Play half, written as steps for the owner, with the one choice that can never be undone (the app ID). Since the owner's decision of 2026-12-18 there is one app in the stores with three tabs, Map, Record and Account (ADR 0008, amendment of 2026-12-17).

## What to do

### 1. Create the Play Console developer account

Go to https://play.google.com/console and sign in with Para's email (`para.ph.info@gmail.com`, as in ticket 01). The fee is $25, paid once. Google asks for the account type:

- **Personal.** In the owner's name. Quick to open. Google requires a closed test with **12 testers opted in for 14 days in a row** before the app can go to production (ticket 07).
- **Organization.** "Para" as the publisher. It needs a **D-U-N-S number** for a registered business (ticket 01 describes asking Dun & Bradstreet; it can take days to weeks). It has no 12-tester rule.

**Recommendation: personal now, unless Para is already a registered business.** A D-U-N-S number needs a registered business, and waiting for one holds up the first upload. The 14-day test clock only starts once testers join, so start it early. If Para registers as a business later, to confirm: whether Google lets an account move from personal to organization or the app has to be moved. Until the owner knows that, the choice is not free to reverse.

### 2. Decide the app's ID (permanent)

The app ID (Play calls it the package name) is unique across all of Google Play and **can never change** after the first upload.

**Recommendation: `ph.para.app`**, for the one store app with the Map, Record and Account tabs.

Today the contributor app uses `ph.para.contributor` (`android/app/build.gradle`, `applicationId`). Keeping it is possible, but "contributor" would then be in the store forever, for an app that is now for everyone. Changing it means changing `applicationId` before the first upload, and anything signed in the old app (a phone's own saved contributions and sign-in) does not carry over to a different ID; to confirm what testers of the download-link app would lose.

The owner decides before step 4. Reply on this ticket with the ID.

### 3. The developer name shown on Play

The name people see under the app title. Suggestion: "Para". To confirm: whether Google accepts it for a personal account (it may ask for the legal name for verification, and show the chosen name publicly).

### 4. Upload a first build to internal testing

In the Play Console, **Create app**, then **Testing, Internal testing, Create new release**, and upload a signed build. This **locks the app ID** from step 2, so step 2 comes first. The build comes from `.github/workflows/contributor-app.yml`; to confirm: whether it makes a Play-ready bundle (`.aab`) or only the `.apk` for download, and who holds the signing key (Play also offers Play App Signing).

### 5. The store title (30 characters at most)

"Para" is shared with many apps on Google Play (a search of Google Play for the name is to confirm). A bare "Para" will be lost among them, so use a descriptive title, for example **"Para: Jeepney & Commute Map"** (26 characters). The app's name under the phone icon stays **"Para"** (it is separate from the store title). A trademark is a separate step, with research pending.

### 6. The location foreground-service declaration

Para records rides in a foreground service of type `location` and asks for "Allow all the time" location. Google wants a declaration and a short video before the app goes past testing. The steps, the video script and the form answers are in [`.scratch/contribute-apk/play-declaration.md`](../../contribute-apk/play-declaration.md). Do it after step 4, in **Policy and programs, App content**.

## Acceptance checks

- A Play Console developer account exists, with the account type chosen.
- The app ID is decided and written on this ticket.
- A first build is in internal testing, so the app ID is locked.
- The store title and the developer name are chosen.
- The foreground-service declaration is submitted.

## Related

- [01: Store accounts and paperwork](01-store-accounts.md) (accounts, D-U-N-S, privacy policy)
- [07: TestFlight and Google's closed test](07-store-testing.md) (12 testers, 14 days; store listing forms)
- [08: Submit](08-submit.md)
- [09: The 1 December checkpoint](09-december-checkpoint.md)
- [ADR 0008](../../../docs/adr/0008-the-commuter-app-is-react-native-expo.md) (one app, three tabs: the amendment)
- [ADR 0006](../../../docs/adr/0006-the-contributor-app-is-a-capacitor-android-app.md) (the Android app and its foreground service)
- [`.scratch/contribute-apk/play-declaration.md`](../../contribute-apk/play-declaration.md)
- `.scratch/commuter-accounts/issues/01-android-map-tab.md` (the app has no Map tab yet)

## Comments

**2026-12-31, which app this is.** The app that goes on Google Play is the native commuter app, Jetpack Compose on the shared Kotlin core, from the repository `ParaOrg/para-mobile` ([ADR 0023](../../../docs/adr/0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md)). It is not the contributor's Capacitor app. The steps above stand, read with this in mind:

- **Step 2:** the ID is the new app's. It has nothing to carry over from `ph.para.contributor`.
- **Step 4:** the first build comes from `para-mobile` (ticket 04), not from `contributor-app.yml`.
- **Step 6:** the first version has no Record tab and records nothing in the background, so it needs no location foreground-service declaration. That comes back if Record does.
