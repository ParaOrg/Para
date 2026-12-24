# Close the database reads

Written 2026-12-24. The owner approved preparing this, not applying it. **Nothing here is applied live.** The steps below are the owner's.

## In short

- Today anyone can read routes and hotspots straight from the database, with the key that is in the page and in this repository. After this, only editors, the nightly publish and the backup can.
- Commuters notice nothing. They read the published files, never the database ([ADR 0001](../../docs/adr/0001-commuters-read-a-published-file.md)).
- The nightly publish used that open door too, so it gets a private one first: a database login, `publish_reader`, that can read the published map and nothing else.
- The order matters. Closing the door before the publish uses its own would stop the nightly publish. The closing file refuses to run until the login is in place and you have changed one `'no'` to `'yes'`.

## Why

`route`, `route_variant`, `stop`, `route_stop`, `stop_entry_point` and `takedown` answer the publishable key. That gives a stranger more than the map:

- the working columns: who made, saved and published each row, the notes, the control points;
- approved work before it is published;
- the project's monthly egress, which they can use up.

Anonymous sign-in is on, so a stranger can also be "signed in". The reads therefore close for signed-in people who are not editors too.

What this does **not** do: the published files stay public, as they must for the map to work. Anyone can still copy the map from para.ph, or from `public/data/` in this repository. This closes the database, not the map.

## How it works

| Piece | What it is |
| --- | --- |
| `publish_reader` (migration `20261224090000`) | A login that may read only the columns the files are made of, of approved rows only, plus which takedowns are in force. It writes nothing. |
| `close_map_reads` (migration `20261224090100`) | Takes the reads from the publishable key and from anyone signed in who is not an editor. Changes no row. |
| `PUBLISH_DATABASE_URL` | The login's address and password, a secret only the "Publish the map" step on `main` is given. |

**With the secret set**, the publish reads only as `publish_reader`. Any failure stops it. It never falls back to the open door.

**Without the secret**, it reads the old way and says so with a warning on the run. This is what keeps the publish working between the merge and the secret. After `close_map_reads` the database refuses that way, so a lost secret stops the publish with a message that names it.

Either way, a table that comes back empty is never published, not even with Force. A loss of over 30% is still refused as before. The live map keeps the last published files while a publish is stopped.

## The owner's steps

Do them in this order. Steps 1 to 5 change nothing for anyone. You can stop after any step and carry on another day.

### 1. Create the login

Supabase → SQL Editor, role `postgres`. Paste all of `supabase/apply/20261224090000_publish_reader_apply.sql` and run it. Then do the same with `20261224090000_publish_reader_check.sql`: it should give 5 rows, every `ok` true.

- **Could go wrong:** any error means nothing was changed. "lock timeout" means a table was busy: wait a minute and run the whole file again.

### 2. Set its password

Make a long random password in your password manager, **letters and digits only**, 40 or more. Then in the SQL Editor, in a new query you don't save:

```sql
alter role publish_reader with password 'the password';
```

- **Could go wrong:** a password with symbols has to be percent-encoded in step 3, and a mistake there reads as a wrong address. Letters and digits avoid it.
- Never paste the password in a chat, an issue or a file in the repository.

### 3. Add the GitHub secret

Supabase → **Connect** → **Session pooler** shows an address. Change its user from `postgres.<project ref>` to `publish_reader.<project ref>` and put the password in. It should look like this:

```
postgresql://publish_reader.<project ref>:<password>@<something>.pooler.supabase.com:5432/postgres
```

GitHub → ParaOrg/Para → **Settings** → **Environments** → **publish** → **Add environment secret**. Name: `PUBLISH_DATABASE_URL`. Not a repository secret: only the `publish` environment is limited to `main`.

- **Could go wrong:** the "Direct connection" address does not work from GitHub. It must be the pooler's.
- **Could go wrong:** the `postgres` address pasted unchanged. The publish refuses it: that login can do everything.

### 4. Merge to `main`

The workflow change goes on its own, first. The rest follows. Both reach `main` in a release as usual.

- **Could go wrong:** merged before step 3, the publish keeps working the old way, with a warning. Nothing breaks.

### 5. Watch one publish succeed

GitHub → **Actions** → **Publish map** → **Run workflow**, on `main`, Force off. Open the **Publish the map** step. It must say:

```
Read as publish_reader: … direction(s), … hotspot(s), … link(s), … entrance(s).
```

The run must be green. "The map is unchanged" is a good result: the new way gave exactly the same map.

- **"Read as anon":** the secret is missing or in the wrong place. Go back to step 3.
- **"password authentication failed":** the password in the secret is not the one from step 2. Set both again.
- **"is not an address this can use" or "signs in as another user":** the secret's text is wrong. Go back to step 3.
- **A certificate error:** stop, and don't close. The publish checks that it is really talking to Supabase; have a session look.
- **To go back at any of these:** delete the secret. The publish reads the old way again.

### 6. Close the door

Only after step 5. Paste all of `supabase/apply/20261224090100_close_map_reads_apply.sql` in the SQL Editor. Change `'no'` to `'yes'` on the `set_config` line near the top, there only, and run it. Then run `20261224090100_close_map_reads_check.sql`: 6 rows, every `ok` true.

It refuses, changing nothing, if the login is missing, if it reads different rows from what the publish reads now, or if someone has changed the read rules since this was written.

### 7. Check, the same day

- Run **Publish map** once more: green, "Read as publish_reader".
- Open the studio and look at a route and a hotspot. Editors read everything as before.
- Tell a session both files are applied, so it records them (`supabase/apply/README.md`, step 4 of each section).

## Undoing it

| If | Do |
| --- | --- |
| After step 6 something is wrong | Run `20261224090100_close_map_reads_revert.sql`. The open reads come back exactly as they were, at once. |
| The publish cannot sign in and the map must go out now | The same file, then delete the secret `PUBLISH_DATABASE_URL`, then run Publish map. |
| You want none of it | Both of those, then `20261224090000_publish_reader_revert.sql`. It refuses while the door is closed, so the order cannot be got wrong. Then withdraw the code. |

None of them changes a route or a hotspot.

## Afterwards

- **Remove the old way.** Once step 7 is done, the read with the publishable key in `scripts/publish/read-database.mjs` can never work again. A small change removes it, and makes a missing secret an error from the start.
- **A new column in the published map** has to be granted to `publish_reader` by a migration applied before the code that reads it reaches `main`. `scripts/publish/map-columns.mjs` lists the columns; the database checks fail when the two differ.
- **The password** is changed as in `docs/operations.md`, Rotating a key.
- **Supabase's certificate** (`scripts/publish/supabase-root-2021.crt`) runs to April 2031. If Supabase changes it sooner, the publish stops with a certificate error and the new one replaces the file.
- **A session that runs a relink script by hand** (`scripts/relink/`) needs `PUBLISH_DATABASE_URL` too once the door is closed. `scripts/import/mrt7-stations.mjs --write` stops working; its stations are already on the map.

## Who read the tables through the open door

| Reader | What happens to it |
| --- | --- |
| The nightly publish (`scripts/publish/`) | Reads as `publish_reader` |
| `scripts/relink/`, `scripts/import/mrt7-stations.mjs` | The same reader, with the secret set by hand |
| The review preview (`scripts/preview/`) | Closed as live will be, and publishes as `publish_reader` |
| The studio | Not affected: it reads signed in, as an editor |
| The public map, the contributor page, the Workers, the watch workflows | Never read these tables |
| `public.get_my_uses`, for contributors | Not affected: it runs with its owner's rights |
| The weekly backup | Not affected: it has its own login |

## Known limits

- `close_map_reads` leaves the signed-in role its table grant, because editors share that role. What a non-editor gets is an empty answer; the publishable key alone gets a refusal.
- Older check files under `supabase/apply/` that expect anyone to read the map, such as `20261223100000_box_bound_and_entry_points_check.sql`, fail if run on live after step 6. That is expected; they belong to migrations already applied.
