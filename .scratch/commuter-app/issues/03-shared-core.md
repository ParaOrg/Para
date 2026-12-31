# 03: The shared Kotlin core

Status: ready-for-agent (once the `para-mobile` repository exists and the parity cases are exported)
Type: task
Who: Opus
Blocked by: the `ParaOrg/para-mobile` repository; this repository's parity-case export

Rewritten 2026-12-31 for ADR 0023: a Kotlin Multiplatform port held by parity cases, in place of importing the TypeScript.

## What to build

- `shared/` in `para-mobile`: a Kotlin Multiplatform module for Android and iPhone. `commonMain` holds the logic, with no Android or iOS code in it.
- **The reader:** the index and the line files, read as [the contract](../../../docs/published-map-contract.md) says a reader must: the shape checked first, unknown fields ignored, a row it can't read left out, an HTML answer refused, ETags sent back, and the last good copy kept. Where the copy is stored is given by each app.
- **The rules the first version uses,** ported from `src/features/routes/model/` and `geo/`: fares, a route's directions and names, the timeline, the ride and its distance, the routes near a point. Names stay the glossary's (`CONTEXT.md`), so the two sides can be read together.
- **The parity cases** in `parity-fixtures/`, copied from this repository's export, and a test in `commonTest` that runs the core against every one. The copy says which commit of this repository it came from.

## Acceptance checks

- Every parity case passes, on the JVM and on an iOS target. Building for iOS needs a Mac or a macOS runner; if there is none yet, say so and run the JVM alone.
- A case changed by hand makes the test fail.
- The core has no Android, Compose or MapLibre import.

## Comments

The comments up to 2026-11-10 are about the React Native plan. What they changed in this repository still stands: the lint block, `MapFileStore`, and the order the kept copies are asked in.

- 2026-11-04: the lint check now exists (`eslint.config.js`, the block for `routes/{model,geo,published}`; PR #689, https://github.com/ParaOrg/Para/pull/689). `published/fetch-index.ts` still uses `caches` on two lines, each with an `eslint-disable-next-line` naming this ticket. Moving it behind an interface is still to do, so the Status stays.
- 2026-11-10 (smmariquit, AI-assisted): `published/fetch-index.ts` no longer touches `caches`. It reads earlier copies through `MapFileStore` (`setMapFileStore`), with no copy until one is given. The web's Cache Storage store is `routes/map/map-file-store.ts`: the public map gives it in `app/public-map/main.tsx`, the contributor page in `contribute/map/published-source.ts` (not its `main.tsx`, which would push its opening chunk past the 31 kB budget). Both `eslint-disable` lines are gone. Branch `refactor/map-file-store`. Still open here: the `@/shared/utils/geo` imports the native spike found (02).
- 2026-11-10 (smmariquit, AI-assisted): the core's one import outside its folders is `@/shared/utils/geo` (15 files). The native spike resolves it with the `@/*` path and a Metro watch folder; the lint block now covers `src/shared/utils/geo.ts` as well. Branch `chore/guard-shared-geo`. Left for this ticket: the app reading the map through `fetchIndex()` with its own `setMapFileStore`, which waits on 02's branch.
- 2026-11-10 (smmariquit, AI-assisted): with no network, `fetchIndex()` now asks the store for the current path's copy before the older paths. The web's worker answers with that copy itself, so nothing changes there; the app, with no worker, needs it. The new map-file test gives a store of its own and reads its copy offline, so 06 (offline map) can build on it.
