# 07: Errors the code catches itself

Status: ready-for-agent
Type: task
Who: Opus
Blocked by: 03
Launch: needed. Reaches `main` with 03 or after it

## Why

03 hears what the code throws and doesn't catch. Much of what can go wrong on a phone the code catches on purpose and turns into a console line, so the page carries on: those are never heard. Two of them matter before launch:

- **The published map's files.** `fetch-index.ts` and `fetch-line.ts` (`src/features/routes/published/`) fetch, validate with Zod and throw, and their callers catch and `console.warn` so the map degrades instead of breaking. A file that answers but fails its schema is a publish or release bug that every phone sees, and today no one hears of it.
- **The studio's queries and mutations.** TanStack Query catches every failure into the query's state; the studio shows its error state, and nobody else knows.

Read `../spec.md` ("The promise", "The page's side") first.

## What to build

1. **The kinds,** in 02's schema already: `data` and `query`.
2. **`data`: a file that answered but is wrong.** Where `fetch-index.ts` and `fetch-line.ts` validate, a schema failure, or a body that isn't JSON, calls `reportError(error, 'data')` before it throws as today. The note's name is fixed (`IndexInvalid`, `LineInvalid`); its message is Zod's issue paths and codes only (for example `variants.12.name: invalid_type`), never the received values, and goes through the scrub like any other. One note per file kind a visit, which 03's dedupe gives.
   - **Never for offline or the network:** a `fetch` that rejects (`TypeError`, the phone offline or on a bad signal), an aborted request, and an HTTP error status are not reported. The first two are the phone's signal; an HTTP error is the site's, which the watch already checks from outside (ready-for-100k 04).
   - Check the other published-map readers beside them (`fetch-areas.ts`, `fetch-establishments.ts`, `fetch-footbridges.ts`, `fetch-landmarks.ts`, `fetch-map-landmarks.ts`, `fetch-terminals.ts`, `map-file.ts`) and give each the same one call where it validates. List them in the PR.
3. **`query`: the studio's failures.** `src/shared/lib/query-client.ts` gains `queryCache: new QueryCache({ onError })` and `mutationCache: new MutationCache({ onError })`, each calling `reportError(error, …)`: `data` for a schema failure from a `features/studio/data/` fetcher, `query` for anything else, and nothing at all when `navigator.onLine` is false or the error is a network `TypeError`. The note's name is the error's (`PostgrestError`, `AuthApiError`) when it is an identifier; its message the error's own, through the scrub. No query key, no variables and no response go in a note: they can hold a route's name or an editor's email. The editor's screens keep their own error states unchanged.
4. **Out of scope:** the `console.warn`s for map dressings (landmarks, terminals, footbridges, places, credits) and kept lists in storage. They are the phone's own trouble, not bugs; a later ticket can add them if the digest shows a need.

## Rules

- `query-client.ts` stays out of the public page's chunks (`vite.config.ts` keeps it out of `shared` today); check that the build's guards still pass.
- The published readers import only `reportError` from `@/shared/lib/error-reports`.
- **Callers use fixed messages.** The scrub cuts what is quoted, but it can't know a name written with no quotes. An error that may reach `reportError` is thrown with fixed words: no person's name, place, search or file's name in it. One breaks this today: `lockRefusal` in `src/features/studio/data/draft-lock.ts:30` puts an editor's name, unquoted, into its message. Before the `query` note is wired, follow where each such message is thrown, and report it under fixed words (or not at all: a refused save is not a bug) while the editor still reads the name on the screen. Look for others in `features/studio/data/`; `signboards.ts` puts a file's name in three.
- Nothing in a note says which route, line or place failed: a line file's id is a route's id. The message carries the schema's paths, not the file's address.

## Tests

- `tests/unit/caught-errors-test.mjs`: with a stand-in `reportError`: an index or line body that fails its schema reports one `data` note with paths and no values; a body that isn't JSON reports one; a rejected `fetch`, an abort and a 404 report nothing; the query cache reports `query` for a server error, `data` for a schema failure, and nothing offline; no note holds a query key, a variable, a received value or an editor's name (a refused save under another editor's lock).

## Acceptance checks

- Light checks here; `npm run check` on CI passes; the public page's first-load sizes stay inside the owner's answer of 2026-12-22, the `error-reports` chunk under its 2 kB cap (say the numbers in the PR).
- On the PR's Preview, with the browser's devtools overriding `/data/index.v6.json` with `{}`: one `data` note is sent and the page shows its usual error state. With the network offline: nothing is sent.

## Comments

**2026-12-22, from 03's review.** Known gaps in the scrub, each found by hand and none produced by any error of Para's found so far: a place in degrees (`14°35′58″N`), digits that aren't ASCII, `Quiapo%20Church`, a bare `q=Quiapo`, and half-width quotes (`｢Quiapo｣`). Fixed words keep them out: check that no message this ticket reports can hold one. Also from 03: only an `Error`'s own words are sent, so pass `reportError` an `Error`, with a name of letters alone (`IndexInvalid`).
