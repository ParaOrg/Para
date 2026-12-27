# 06: Contributors, three small leftovers

Status: resolved (2026-12-26, `../../studio-redesign/issues/07-contributors.md`)
Blocked by: 02

Found while 02 was reviewed. None of them shows a withdrawn recording's place, so they waited. Each is its own change. No new look: where words are new, reuse the ones the studio already has.

## 1. A deleted recording reads "Withdrawn" while the list can't be read again

A check or a read of one recording that is refused can't tell withdrawn from deleted, so `remember` (`src/features/studio/data/unavailable-recordings.ts`) keeps `refused` as withdrawn. Its row then says "Withdrawn" until the list is read again, which sets it right. While that read fails, a recording another editor deleted, or its contributor did, goes on saying its contributor withdrew, which is not true.

Wanted: the row says only what is known. Its place still leaves the map at once, and it still waits for nothing.

## 2. Hidden turned on while its read fails

Hidden on is another list with its own read (`contributionKeys.list(days, showHidden)`). When that fails and was never read before, the panel says the recordings could not be read and the map empties, though the same period without the hidden ones is still held. The same goes for another period.

Wanted: turning Hidden on never takes away what was already read. What is held stays, under the small Try again the panel shows when a later read fails, and it does not pass for the list with the hidden ones in it.

## 3. No time limit on Use this line, or on the check before a save

Hide, Delete and Block give up after 15 seconds (`src/features/studio/data/answer-limit.ts`). The check whether a recording is still available has no limit (`isUploadAvailable` in `src/features/studio/data/upload-available.ts`). With a signal that never answers, Use this line and Draw a hintuan here stay disabled, and a save stays on its busy button, for as long as the browser waits. With no signal at all they end by themselves, but only after 7 seconds: the Supabase client asks a read again three times first.

Wanted: the same limit, and words that say the recording could not be checked and to try again. It changes nothing, so nothing "may still have been" done. No drawing starts and no save is written without a yes.

## What stays

- A no from any read or check, whichever comes first, takes the recording's place off the map at once and is kept.
- A drawing begun from a recording is never lost by a check that fails: it stays open, to be saved again.

## Done when

`npm run check` passes, with a unit check for each that fails without its change. `studio-contributors-test.mjs` covers the second and the third.
