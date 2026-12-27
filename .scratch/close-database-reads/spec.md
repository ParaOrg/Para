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

Either way, a read with no direction, no hotspot or no link at all is never published, not even with Force. A loss of over 30%, or every station's entrances gone at once, is refused unless Force is ticked, as before: an editor may delete the last entrance on purpose. The live map keeps the last published files while a publish is stopped.

## The owner's steps

Seven parts, 25 small actions, in this order. Parts A to E change nothing for anyone. You can stop after any part and carry on another day.

If you see something this page doesn't mention, stop there and send a session a picture of it. Hide the password first. Nothing breaks while you wait.

**Two pages you will use**

- **The SQL editor:** [a new query for Para's database](https://supabase.com/dashboard/project/smzwbqxttdyvohuizynl/sql/new). If it shows a role next to the Run button, it must be `postgres`.
- **The files:** links below open them on GitHub, on `staging`. They work once a session has merged this change into `staging`. To copy a file, press **Copy raw file** (two small squares, top right of the file). A link that says "404" means the change isn't on `staging` yet: stop and ask a session.

### A. Create the login

The publish gets its own key to the database. Nobody uses it yet.

1. **Do:** open [publish_reader_apply.sql](https://github.com/ParaOrg/Para/blob/staging/supabase/apply/20261224090000_publish_reader_apply.sql) and press **Copy raw file**.

   **You see:** a tick for a moment. The file is copied.
2. **Do:** open the SQL editor, paste, and press **Run**. If it asks you to confirm, confirm.

   **You see:** "Success. No rows returned".

   **If you see an error in red:** nothing was changed.
   - It says "lock timeout": the database was busy. Wait a minute and press **Run** again.
   - It says "already applied": it worked the first time. Go on.
   - Anything else: stop and send it to a session.
3. **Do:** open [publish_reader_check.sql](https://github.com/ParaOrg/Para/blob/staging/supabase/apply/20261224090000_publish_reader_check.sql), copy it, paste it in a **new** query, and press **Run**.

   **You see:** a table with 5 rows, and `true` in the last column of each.

   **If you see** "FAILED", an error or a `false`: stop and send it to a session. The login has no password yet, so nobody can use it.

### B. Give it a password

4. **Do:** in your password manager, make a new password: **letters and digits only**, 40 long. Save it as "Para publish_reader".

   **You see:** a long password with no symbols. Symbols would have to be written in a special way in part C.
5. **Do:** in a **new** query, paste this line. Put your password between the quotes, in place of `THE-PASSWORD`, and press **Run**.

   ```sql
   alter role publish_reader with password 'THE-PASSWORD';
   ```

   **You see:** "Success. No rows returned".

   **If you see** `role "publish_reader" does not exist`: part A isn't done. Go back to action 1.
6. **Do:** delete that query. Clear the text, and if the list on the left has a query with this line in it, delete it there.

   **You see:** no query in the list that holds the password.

   We couldn't confirm where else Supabase keeps the text of a query you ran, so use this password for nothing else.

Never paste the password in a chat, an issue or a file in the repository.

### C. Give the password to the publish

7. **Do:** open [Para's project in Supabase](https://supabase.com/dashboard/project/smzwbqxttdyvohuizynl), press **Connect** at the top, and find **Session pooler**.

   **You see:** an address that starts with `postgresql://postgres.smzwbqxttdyvohuizynl:` and has `pooler.supabase.com:5432` in it.

   **If it has** `db.` and no `pooler`: that is the direct connection, which GitHub can't reach. **If it has** `6543`: that is the transaction pooler. Choose Session pooler.
8. **Do:** copy it into a note in your password manager, and change two things: `postgres.` before the project's name becomes `publish_reader.`, and `[YOUR-PASSWORD]`, brackets too, becomes the password from action 4.

   **You see:** one line like this, with no spaces and no brackets:

   ```
   postgresql://publish_reader.smzwbqxttdyvohuizynl:THE-PASSWORD@…pooler.supabase.com:5432/postgres
   ```
9. **Do:** open [Para's environments on GitHub](https://github.com/ParaOrg/Para/settings/environments) and press **publish**.

   **You see:** a page with **Environment secrets**, and `PUBLISH_DEPLOY_KEY` already in the list.

   **If** `PUBLISH_DEPLOY_KEY` **isn't there:** you are in another environment. Go back and choose `publish`.
10. **Do:** press **Add environment secret**. Name: `PUBLISH_DATABASE_URL`. Value: the line from action 8. Press **Add secret**.

    **You see:** `PUBLISH_DATABASE_URL` in the list. GitHub never shows its value again.

    **If you made a mistake:** press the pencil beside it and paste the line again.

### D. Let the code out

Sessions prepare the merges: first the workflow change on its own, then the rest, both into `staging`, then the release from `staging` to `main`. You only approve the release.

11. **Do:** ask a session: "Is close-database-reads in the release?"

    **You see:** a yes, and the link to the release's pull request, with its checks green.

    **If the checks are red:** don't merge. The session fixes it.
12. **Do:** open the pull request and merge it, as with any release.

    **You see:** "merged".

    **If parts A to C aren't finished yet:** nothing breaks. The publish goes on reading the old way, with a warning, until they are.

### E. Watch one publish work

13. **Do:** open [Publish map](https://github.com/ParaOrg/Para/actions/workflows/publish-map.yml) and press **Run workflow**. Leave the branch on `main` and Force **off**. Press the green **Run workflow**.

    **You see:** a new run at the top of the list after a few seconds. Reload the page if it isn't there.
14. **Do:** open the run, press **publish**, and wait for it to end.

    **You see:** a green tick.

    **If it is red:** do action 15 anyway. The step says why.
15. **Do:** open the step **Publish the map** and look for the line that starts with "Read as".

    **You see:**

    ```
    Read as publish_reader: … direction(s), … hotspot(s), … link(s), … entrance(s).
    ```
    "Unchanged" further down is a good result too: the new way gave exactly the same map.

| If the step says | Then |
| --- | --- |
| `Read as anon` | The publish didn't get the secret. Do 9 and 10 again, then 13. |
| `is not an address this can use`, or `signs in as another user` | The secret's text is wrong. Do 8 to 10 again, then 13. |
| `password authentication failed` | The passwords in 5 and 8 differ. Do 4 to 10 again, then 13. |
| Something about a certificate | Stop. The publish couldn't prove it was talking to Supabase. Send it to a session. |
| Anything else | Stop and send it to a session. |

**To go back at any point here:** on the page from action 9, delete `PUBLISH_DATABASE_URL`. The publish reads the old way again.

### F. Close the door

**Only when action 14 was green and action 15 said "Read as publish_reader".** Closing sooner stops the nightly publish.

16. **Do:** open [close_map_reads_apply.sql](https://github.com/ParaOrg/Para/blob/staging/supabase/apply/20261224090100_close_map_reads_apply.sql), copy it, and paste it in a **new** query. Don't run it yet.

    **You see:** a long text that starts with "Para — apply 20261224090100_close_map_reads.sql".
17. **Do:** near the top, find the one line with `para.published_as_publish_reader`. Change `'no'` to `'yes'`, there only, and keep the quotes.

    **You see:**

    ```sql
    do $$ begin perform set_config('para.published_as_publish_reader', 'yes', true); end $$;
    ```
18. **Do:** press **Run**. If it asks you to confirm, confirm.

    **You see:** "Success. No rows returned". Strangers can no longer read the map from the database.

    **If you see an error in red:** nothing was changed. The door is still open and all works as before.
    - It says "lock timeout": wait a minute and press **Run** again.
    - It says "with 'no' changed to 'yes'": action 17 wasn't done. Do it and press **Run** again.
    - It says "already applied": it worked the first time. Go on.
    - Anything else: stop and send it to a session.
19. **Do:** open [close_map_reads_check.sql](https://github.com/ParaOrg/Para/blob/staging/supabase/apply/20261224090100_close_map_reads_check.sql), copy it, paste it in a **new** query, and press **Run**.

    **You see:** a table with 6 rows, and `true` in the last column of each.

    **If you see** "FAILED", an error or a `false`: undo it (below), then send it to a session.

### G. Check, the same day

20. **Do:** run Publish map once more, as in 13 to 15.

    **You see:** green, and "Read as publish_reader".

    **If not:** undo it (below).
21. **Do:** open [the studio](https://para.ph/studio/) and sign in.

    **You see:** the routes and hotspots, as always.

    **If the map is empty:** reload once. Still empty: undo it (below).
22. **Do:** press one route, then one hotspot.

    **You see:** each opens, with its lines and its details.

    **If not:** undo it (below).
23. **Do:** open [the public map](https://para.ph/) on your phone.

    **You see:** the same map as before. It never read the database.
24. **Do:** tell a session: "publish_reader and close_map_reads are applied". It writes that down and removes the old way of reading.

    **You see:** its pull request, later.
25. **Do:** the next morning, look at [Publish map](https://github.com/ParaOrg/Para/actions/workflows/publish-map.yml) again.

    **You see:** the night's run, green.

    **If it is red:** the live map still shows the last good one. Send the run to a session.

## Undoing it

None of this changes a route or a hotspot.

**After part F something is wrong:**

1. **Do:** open [close_map_reads_revert.sql](https://github.com/ParaOrg/Para/blob/staging/supabase/apply/20261224090100_close_map_reads_revert.sql), copy it, paste it in a **new** query, and press **Run**.

   **You see:** "Success. No rows returned". Everything reads as it did before part F, at once.

   **If you see** "lock timeout": wait a minute and press **Run** again.
2. **Do, only if the publish can't sign in:** delete the secret `PUBLISH_DATABASE_URL` (the page from action 9), then run Publish map as in 13.

   **You see:** green, and "Read as anon".

**You want none of it:** do both, then run [publish_reader_revert.sql](https://github.com/ParaOrg/Para/blob/staging/supabase/apply/20261224090000_publish_reader_revert.sql) the same way. It refuses while the door is closed, so you can't get the order wrong. Then ask a session to take the code out.

## Afterwards

- **Remove the old way.** Once part G is done, the read with the publishable key in `scripts/publish/read-database.mjs` can never work again. A small change removes it, and makes a missing secret an error from the start.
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
- Older check files under `supabase/apply/` that expect anyone to read the map, such as `20261223100000_box_bound_and_entry_points_check.sql`, fail if run on live after part F. That is expected; they belong to migrations already applied.
