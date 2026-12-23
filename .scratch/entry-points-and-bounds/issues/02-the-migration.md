# 02: The migration

Status: ready-for-agent
Type: task
Blocked by: 01. The owner applies it to the live database

Read `../spec.md` and ADR 0021 first.

## What to build

The spec's section a: the column `stop.bound`, the table `stop_entry_point` with its policies, a check of which bounds a line's entrances may have, and the four functions a hotspot's draft goes through (`private.payload_ok`, `private.payload_of`, `private.apply_draft`, `public.refresh_draft_base`), each copied whole from `supabase/schema/snapshot.sql` with only the new parts added.

With it go the paste files (apply, check, revert), a verify script, the ledger, the snapshot, the backup's list of tables and `src/shared/types/database.types.ts`. The revert refuses while any bound or entry point exists.

## Files

`supabase/migrations`, `supabase/apply`, `supabase/verify`, `supabase/schema/snapshot.sql`, `src/shared/types/database.types.ts`.

## Acceptance checks

- A payload without the new keys leaves both fields alone.
- Unpublish and put back keep them.
- An LRT-2 "Northbound" entrance is refused, and a bound on a train's or the ferry's box.
- `anon` reads approved rows only and can't write.
- Without the added parts, each function is its old text.
