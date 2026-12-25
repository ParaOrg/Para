# 03: Files a route lists, but the library doesn't know, join the signboard with their picture

Status: ready-for-agent
Type: task
Blocked by: 01, 02

A route can list a picture's file that no signboard has: one uploaded from the drawing screen before the library was there, or by an older studio still open in a tab. The card shows it as "Unnamed signboard", to switch off. Add the same picture to the library and it becomes a second file of the same drawing: the route goes on showing the unnamed one, the new signboard reads "no route", and switching it on shows the picture twice.

When a picture is added whose cleaned drawing is the one in files the routes list and the library doesn't know, those files belong to the new signboard.

## What it takes

- **The database.** A signboard's further files are in `signboard.other_file_names`, which editors may not write: only the import does. `save_signboard` takes a list of them for a new signboard (`p_other_file_names`), and editors get the right to insert that column. The rule that one file name belongs to one signboard stays (its trigger covers both columns). A new migration, or in `20261224100000_signboard_library.sql` while that is not applied: paste file, check, revert, verify script, snapshot and types with it.
- **The studio.** Before a new signboard is saved, the files listed by an approved direction or by a draft, and by no signboard, are read from the bucket, cleaned and fingerprinted (`cleanedSignboard`, `signboardFingerprint`), and those with the new picture's fingerprint are sent along. A file that can't be read is left as it is and stops nothing. The files are read once a page, not at each save.

## Why it was left out

After `apply/20261224110000_old_signboards_apply.sql` the library knows every file a route lists, so none is unknown until someone adds a picture the old way. It needs a new right for editors in the database, which is more than the picture check was reviewed for.

## Done

- The browser suite's `unknown.svg` added as a new signboard: the route lists it under its name, and once.
- A unit check that a file with another drawing, and one that can't be read, stay out.
- `supabase/verify/signboard-library.sh` covers the new list, a file taken already among them.
