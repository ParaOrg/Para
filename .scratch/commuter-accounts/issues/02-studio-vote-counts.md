# 02: Studio vote counts

Status: blocked (the `route_vote` migration applied, then `database.types.ts` regenerated from the live database)
Type: task
Who: An Opus builder, once the owner has applied the migration
Blocked by: #1558 merged and its migration applied; the types regenerated

## Why it waits

The studio reads votes through `features/studio/data/`, typed by `src/shared/types/database.types.ts`. That file is never edited by hand (CLAUDE.md), and this PC cannot regenerate it (`supabase start` needs Docker). So the studio's read waits for the table to exist in the live database and for the types to be regenerated from it. #1568 ships the public trip card's vote only.

## What to do

1. Read a route's vote counts by answer (Yes, Maybe, No) in `features/studio/data/`: a key factory, a fetcher that counts `route_vote` rows by `route_id` and `answer` and checks each count with Zod, and a `use…Query` hook.
2. Show them to an editor in both places a route opens: the trip card's extras on a phone (`trip-card-extras.tsx`) and the route line detail on a computer (`route-line-detail.tsx`), with loading, error (Try again) and "None yet" states. Under 5 votes, say commuters see a level from 5 votes.
3. Add `route_vote` to the fake studio database (`tests/e2e/lib/fake-studio-db.mjs`, `save-studio.mjs`) and check the counts in `save-edit-test.mjs` on a computer-width studio.

A first version was written on `claude/route-confidence-ui` (commits f8b51dc5 and 0b5e021b) and taken out before review; start from it.

## Acceptance checks

- An editor sees "Yes N · Maybe N · No N" for a route in both layouts; a non-editor sees nothing.
- `database.types.ts` is the generator's output, untouched by hand.

## Comments
