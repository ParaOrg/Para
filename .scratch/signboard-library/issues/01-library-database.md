# 01: The library's tables, and the old signboards in them

Status: claimed
Type: task
Blocked by: none

Read `../spec.md` first.

- A migration with its apply, check and revert files, made as the last ones were (`supabase/migrations/README.md`, `supabase/apply/README.md`), and the snapshot, types and verify suite kept true.
- A signboard: id, name, file name in the `signboards` bucket, fingerprint (unique) of the cleaned SVG, the other file names of the same picture, who made it and when, and when it was taken out, if it was. A file name belongs to one signboard only.
- Its hotspots: signboard and stop, once each. A hotspot deleted takes its rows with it.
- Row Level Security on both: editors read and write by the pattern the other studio tables follow; `anon`, contributors and `publish_reader` read nothing; `backup_reader` reads all. Grants match.
- **The old boards.** The 39 published files are in `public/data/signboards/`. Group them by picture. Bring in 23 signboards, each with all its file names, and a name read from the picture as an editor would write it. Give one its hotspots only where the board names a published hotspot plainly; leave the rest with none. List every name and match for the owner. Bringing them in can be run twice without harm, and never touches a route.
- Checks in `supabase/verify/run.sh`, on Postgres 17: who can read and write, the same picture refused twice, and undo leaves the database as it was.

Not applied to the live database.
