# The Android app's Map tab shows the public map inside the app

Status: needs-triage
Type: task

## What is there now

The app tabs (CONTEXT.md, App tabs) are on both web pages and in the Android app. In the app the bar has Record and Account only: `mapPageHref()` (`src/features/contribute/toolbar/map-page.ts`) gives no Map there, as it gives none where the site shows Coming soon. Sending Map to the site in the phone's browser would work (Capacitor hands any address outside `https://localhost` to Android), but the commuter would leave the app, and production's `/` shows Coming soon for now.

## What it would take to carry the public map in the app

The app is the contributor page's own build (`vite.apk.config.ts`, ADR 0006), served by Capacitor from `dist-apk/` at `https://localhost/`. A second entry is the smallest sound way, and it is more than a config line:

1. **A second page in the app's build.** `vite.apk.config.ts` builds `contribute/index.html` alone and moves it to the root. It would build `index.html` (the public map) too, under its own path (say `map/index.html`), and the tabs would link the two local pages in the app (`mapPageHref()`, `isMapHost()` and the public map's `APP_TAB_HREF.record` / `.account` would read the build mode).
2. **The published map from the site.** The public map reads `/data/...` (the index, line files, route tiles, areas, establishments, landmarks, footbridges) from its own origin. In the app that origin is `https://localhost`, which has none of it. Every reader in `features/routes/published/` would take an absolute base (`https://www.para-commute.org`) in the app's build, and the site would answer `/data/` with CORS for `https://localhost`, or the app would carry a copy, which goes stale.
3. **Tiles and signboards.** The tiles Worker's CORS list (ADR 0007) and the signboards' R2 (ADR 0016) would allow `https://localhost`.
4. **No offline worker in the app.** The public map registers its service worker and install prompt (`features/published-map`); in the app those are off, and the map's offline copy would need another home (Capacitor's own files, or none).
5. **The build guards.** `scripts/checks/check-build.mjs` proves the public page carries no Supabase, studio or contributor code; the app's build would need the same proof for its map entry, and the web bundle still carries no Capacitor (ADR 0006).
6. **The emulator jobs** (`contributor-app.yml`) would open the Map tab and see routes drawn.

This touches `.github/` (its own PR), the Worker's CORS, and the published map's readers, so it is a change of its own, after the owner's choice of which app becomes the one store app with three tabs (ADR 0008's amendment, accepted 2026-12-18): if it is the Capacitor app, this is its first step; if it is the React Native app, the Capacitor app may keep its two tabs, or link to the site's map once it is public.

## Acceptance

- In the app, a Map tab shows the public map without leaving the app, and Record and Account come back to the contributor page.
- The map draws routes in the app with and without a signal it had before.
- `check-build.mjs` and the APK workflow prove the app's map entry carries no Supabase, studio or contributor code, and the web bundle no Capacitor.

## Comments

**2026-12-31.** The app in the stores is the native commuter app, not the Capacitor one ([ADR 0023](../../../docs/adr/0023-the-commuter-apps-are-native-on-a-shared-kotlin-core.md)), so carrying the public map inside the Capacitor app is no longer its first step.
