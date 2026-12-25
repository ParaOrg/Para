# Checking a migration on a throwaway database

`run.sh` builds a fresh database from every migration in ledger order on a
plain Postgres (no Supabase project), adds rows as the live project has them,
applies 0018 over them twice through `../apply/0018_apply.sql` (the file the
owner pastes), then checks it, and undoes it on a second database:

- `bootstrap.sql`: stand-ins for what the migrations expect of Supabase
  (`anon`, `authenticated`, `auth.users`, `auth.uid()`, `storage`), and the
  default grants a project gives the API roles on new tables, sequences and
  functions in `public`. Only for a throwaway server.
- `before-0018.sql`: rows that exist before the migration.
- `after-0018.sql`: reads as `anon`, a signed-in non-editor and an editor;
  uniqueness on approved rows (routes, loops, terminals); the two guards; the
  takedown log; the aggregate revision; drafts.
- `concurrency.sh`: two sessions race an approval against a take-down of one
  of its ends, in both orders.
- `after-0022.sql`, after `../apply/0022_apply.sql` (twice) and
  `../apply/0022_check.sql`: the review operations refuse anon and
  non-editors; a malformed payload is `bad_payload`; draft saves leave
  `route`/`stop` untouched; approve writes the hotspot, route, direction,
  signboards and links, and a retry is `no_draft`; a link changed after
  drafting is a `conflict` that leaves the route and draft as they were;
  stale send-back/discard are `revision_mismatch`; emptying every direction
  takes the route down (logged); put back and take down refuse a repeat.
- `concurrency-0022.sh`: two sessions race `approve_draft` against a live
  edit of its route in both orders (edit first: `conflict`, nothing applied;
  approval first: it lands whole and the edit lands on top) and against a
  second approval of the same draft (`approved` / `no_draft`).
- `deadlock-0022.sh`: a third session holds a direction row so one approval
  stops part-way while a second starts: a route approval adding hotspot S
  against S's approval linking that route (`approved` / `conflict`), two
  route approvals sharing terminal T (both `approved`), and a route approval
  against taking T down (`approved` / `blocked`). None may deadlock or raise.
- `after-0022.sql` also refuses missing or wrong `links` (absent, null, an
  object, a string, a bad link, a bad id) at claim and at approve, plus bad
  values (unknown mode, no name, a link to no row): the approved links, both
  revisions and the draft stay.
- `../apply/0018_check.sql` must be all true after the apply, and
  `../apply/0018_revert.sql` must refuse over a takedown and, on a clean
  database, leave a schema dump identical to one 0018 never touched.

```sh
docker run -d --name pg-verify -e POSTGRES_PASSWORD=pw postgres:17
PSQL="docker exec -i pg-verify psql -U postgres" supabase/verify/run.sh
docker rm -f pg-verify
```

A third database applies 0018, then 0022, then `../apply/0022_revert.sql`
twice: the schema dump must match 0018 alone, the ledger row must be gone,
and re-applying 0022 must pass `0022_check.sql` again.

It ends with `0022 revert: schema as before 0022 (twice), ledger row gone,
re-apply passes 0022_check.sql`, or stops at the first failure.

## studio-drafts.sh

The studio's draft saves (`src/features/studio/data/draft-save.ts`) end to end. Each payload is built by the studio's own
code (`studio-drafts.mjs`) from the rows as they stand, claimed as an editor,
submitted and approved. It checks that a stored draft changes no approved row
(a hash of every fixture row before and after each claim), and that approval
applies exactly the payload: an edit that drops a hintuan the line no longer
passes and keeps a ticked terminal, a signboard list, a direction emptied, the
last one taking the route down, a new route with its empty slot, and a new
hotspot. A live edit after drafting makes approval answer `conflict`, with the
approved rows left as that edit made them. Needs `node` (24) on the PATH.


## Reviewed approval entry points

`run.sh` also applies `20261018112757_reviewed_draft_approval.sql` twice and runs
`reviewed-draft.sql`. A stale reviewer is refused even after another editor
changes and re-submits the draft. A stale approved-base comparison is refused;
an explicit base refresh changes only the draft and requires resubmission.
Anonymous and non-editor calls are refused. All test fixtures are rolled back.
The new recovery script runs twice and restores the exact 0022 schema.
This is disposable verification only; the new migration is not applied live.

## contributions.sh

The contributions migration (`migrations/20261019125900_contributions.sql`) on
databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/contributions.sh

It applies the paste file twice (the second run must stop and change nothing),
requires `20261019125900_contributions_check.sql` all `t`, then runs
`after-contributions.sql`:

- anon reaches no table and cannot save
- a phone saves; a resend answers `already saved` and writes nothing
- the server stamps the contributor and the times
- a phone reads only its own contributions and its own contributor row, never points
- phone B cannot read A's, save over A's id, delete A's or add points to them
- the editor reads everything and deletes nothing
- refused whole, with no row or point left behind: faster than 150 km/h, outside
  the Philippines, more than 14,400 points, totals that disagree, longer than
  6 hours, time not increasing, a description over 1,000 characters
- the 21st save in 24 hours is refused, and a resend at the cap is still `already saved`
- a blocked phone saves nothing and cannot delete its contributor row
- deleting a contribution takes its points and hintos; deleting again is a no-op
- deleting the auth user cascades

`contributions-race.sh` sends one recording twice at once: `saved` and
`already saved`, one row. The revert must refuse while contributions are
stored; on a second database, apply then revert twice leaves the schema as
before, and re-applying passes the check.

## contribution-use.sh

`migrations/20261022090000_contribution_use.sql` on databases of its own, run
last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/contribution-use.sh

It applies every earlier migration, contributions through its paste file, then
applies `../apply/20261022090000_contribution_use_apply.sql` twice (the second
run must stop and change nothing), requires `…_check.sql` all `t`, then runs
`after-contribution-use.sql`:

- anon reaches nothing and blocks no one
- a phone reads and adds no uses, blocks no one, and cannot unblock itself or touch its contributor row
- an editor adds, reads and deletes uses; a duplicate link, a bad kind and a forged `editor_id` are refused; nothing is updated
- block stamps who, when and why, and a blocked phone fails `can_contribute()`; unblock clears all three; an unknown phone is refused
- `retire_month` refuses a recent month and a non-month, then cuts 200 m off each end, drops the hintos near the ends, clears the text, unlinks the phone and drops the piece; the use stays; a second run changes nothing
- `add_months` makes the next pieces

The revert must refuse over a blocked contributor and over a stored use; on a
second database, apply then revert twice leaves the schema as before, and
re-applying passes the check. The script needs a server that has `anon`,
`authenticated` and `service_role` already, like `contributions.sh`.

## signup-hook.sh

`migrations/20261023090000_signup_hook.sql` on databases of its own, run last
by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/signup-hook.sh

It applies every earlier migration, then `../apply/20261023090000_signup_hook_apply.sql`
twice (the second run must stop and change nothing), requires `…_check.sql` all
`t`, and calls the hook with each of the three roles:

- as `supabase_auth_admin`: an anonymous event returns `{}`; an email event and an event with no anonymous flag return the 403 error object
- as `anon` and `authenticated`: permission denied

On a second database, apply then revert twice leaves the schema as before, and
re-applying passes the check. The script creates `supabase_auth_admin` when the
server lacks it (a real Supabase project has it).

## contributor-accounts.sh

`migrations/20261024090000_contributor_accounts.sql` on databases of its own, run last
by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/contributor-accounts.sh

It applies every earlier migration, the contributions and contribution_use paste files, then
`../apply/20261024090000_contributor_accounts_apply.sql` twice (the second run must stop and change
nothing), requires `…_check.sql` all `t`, and runs `after-contributor-accounts.sql` as the real roles:

- `set_profile` refuses a signed-out and an anonymous caller, a bad number and a bad name, trims, and edits
- a contributor cannot select the phone, insert a name or update its profile; an editor reads names, not phones; `anon` reads nothing and calls nothing
- a claim moves exactly the anonymous identity's contributions (with their hintos), nobody else's; a newer `begin_claim` replaces the earlier token; a repeat is 0; another account's reuse, an expired token, an unknown token and a token of an upgraded identity do nothing; a block carries over

The revert refuses over a stored name. On a second database, apply then revert twice leaves the
schema as before, and re-applying passes the check.

## account-stats.sh

`migrations/20261031090000_account_stats.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/account-stats.sh

It applies every earlier migration, the contributions, contribution_use and contributor_accounts
paste files, then `../apply/20261031090000_account_stats_apply.sql` twice (the second run must stop
and change nothing), and runs `…_check.sql`: its rolled-back behaviour part must raise nothing and
leave no row behind, and its 9 read-only rows must be `t`. The revert refuses over a stored split
and over retired totals. On a second database, apply then revert twice leaves the schema as before,
and re-applying passes the check.

## delete-my-account.sh

`migrations/20261031100000_delete_my_account.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/delete-my-account.sh

It applies every earlier migration, the contributions, contribution_use, contributor_accounts and
account_stats paste files, then `../apply/20261031100000_delete_my_account_apply.sql` twice (the
second run must stop and change nothing), and runs `…_check.sql`: its rolled-back behaviour part must
raise nothing and leave no row behind, and its 5 read-only rows must be `t`. On a second database,
apply then revert twice leaves the schema as before, and re-applying passes the check.

## delete-account-keep-uploads.sh

`migrations/20261101090000_delete_account_keep_uploads.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/delete-account-keep-uploads.sh

It applies every earlier migration and the contributor paste files as live has them (account_stats,
delete_my_account, contribution_fare), then `../apply/20261101090000_delete_account_keep_uploads_apply.sql`
twice (the second run must stop and change nothing), and runs `…_check.sql`: its rolled-back behaviour
part must raise nothing and leave no row behind, and its 7 read-only rows must be `t`. On a second
database, apply then revert twice leaves the schema as before, and re-applying passes the check. On a
third, a ride kept from a deleted account makes the revert refuse and change nothing. On a fourth,
an upload still committing when its person deletes their account and keeps their uploads is kept,
not deleted. `bootstrap.sql` has a stand-in for GoTrue's `auth.audit_log_entries` for it.

## contribution-fare.sh

`migrations/20261031110000_contribution_fare.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/contribution-fare.sh

It applies every earlier migration, the contributions, contribution_use, contributor_accounts and
account_stats paste files, then `../apply/20261031110000_contribution_fare_apply.sql` twice (the
second run must stop and change nothing), and runs `…_check.sql`: its rolled-back behaviour part must
raise nothing and leave no row behind, and its 7 read-only rows must be `t`. The revert refuses over a
stored fare, over retired totals counting one and over an E-Jeep ride. On a second database, apply then revert twice
leaves the schema as before, and re-applying passes the check.

## delete-account-refuse-uploads.sh

`migrations/20261105090000_delete_account_refuse_uploads.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/delete-account-refuse-uploads.sh

It applies every earlier migration and the contributor paste files as live will have them
(account_stats, delete_my_account, contribution_fare, delete_account_keep_uploads), then
`../apply/20261105090000_delete_account_refuse_uploads_apply.sql` twice (the second run must stop and
change nothing), and runs `…_check.sql`: its rolled-back behaviour part must raise nothing and leave
no row behind, and its 5 read-only rows must be `t`. On a second database, without
delete_account_keep_uploads, the apply refuses and writes no ledger row. On a third, apply then revert
twice leaves the schema as before, and re-applying passes the check.

## review-rules.sh

`migrations/20261105120000_review_rules.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/review-rules.sh

It applies every earlier migration and the review paste files as live has them (0018, 0022,
reviewed_draft_approval, draft_update_own), then `../apply/20261105120000_review_rules_apply.sql` twice
(the second run must stop and change nothing), and runs `…_check.sql`: its rolled-back behaviour part
must raise nothing and leave no row behind, and its 9 read-only rows must be `t`. The behaviour part
proves that an approval with unchanged links moves no neighbour's revision (route and hotspot), that a
changed link is written and moves only the hotspots it touches, that a hotspot listed twice is still
`refused`, that Keep rebuilds a hintuan's links from the approved directions (and keeps its own list when
the draft moves the outline) and keeps a terminal's ticked links only, that an editor cannot update
`base_revision`, `editor_id`, `subject_id`, `kind` or `is_new`, that another editor cannot update, delete
or discard someone's draft (`not_your_draft`) while the maker can, and that a maker-less draft is
discarded by any editor. Then `after-0022.sql` (its one direct `base_revision` fixture step run as
postgres), `concurrency-0022.sh`, `deadlock-0022.sh`, `studio-drafts.sh` and `reviewed-draft.sql` run
again over it. On a second database, without draft_update_own, the apply refuses and writes no ledger
row. On a third, apply then revert twice leaves the schema as before, and re-applying passes the check.

## draft-update-makerless.sh

`migrations/20261105130000_draft_update_makerless.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/draft-update-makerless.sh

It applies every earlier migration and the review paste files as live has them (through review_rules),
then `../apply/20261105130000_draft_update_makerless_apply.sql` twice (the second run must stop and change
nothing), and runs `…_check.sql`: its rolled-back behaviour part must raise nothing and leave no row
behind, and its 4 read-only rows must be `t`. The behaviour part proves that any editor edits a draft
whose maker is gone and it stays maker-less, that nobody can set `editor_id`, that another editor still
cannot edit, delete or discard a draft whose maker is there, that a maker-less draft is discarded by any
editor and not deleted directly, and that the maker edits their own. On a second database, without
review_rules, the apply refuses and writes no ledger row. On a third, apply then revert twice leaves the
schema as before, and re-applying passes the check.

## draft-published.sh

`migrations/20261105160000_draft_published.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/draft-published.sh

It applies every earlier migration and the review paste files as live has them (through
draft_update_makerless), with a taken-down route and a draft as live has them, then
`../apply/20261105160000_draft_published_apply.sql` twice (the second run must stop and change
nothing). It checks the backfill: every row's last save from `status_at` and `owner_id`, a publish date
only on approved rows, no revision or `updated_at` moved, the draft's base and last saver kept. Then
`…_check.sql`: its rolled-back behaviour part must raise nothing and leave no row behind, and its 8
read-only rows must be `t`. `draft-published-race.sh` races `publish_draft` against a live edit of its
route (edit first: `conflict`, nothing applied; publish first: it lands whole, the edit on top), against
a second publish of the same draft (`approved` / `no_draft`), and against `unpublish` in both orders
(publish first: published, then down with a draft of what was published; unpublish first: down, the
draft rebased, the publish `revision_mismatch`); none may deadlock. Then every fixture route and hotspot
is unpublished, routes first; the drafts left are read by the studio's own code
(`unpublished-drafts.mjs`: a route's payload parses into the studio's draft state and builds back into
the same payload; a hotspot's opens in Edit with its links), and publishing them all, hotspots first,
puts back exactly the map that was there. Then `after-0022.sql`, the two race scripts, `studio-drafts.sh`
and `reviewed-draft.sql` run again over it, as the studio on `main` still uses the old path, and every
route it approved is stamped. On a second database, without draft_update_makerless, the
apply refuses and writes no ledger row. On a third, apply then revert twice leaves the schema as
before, and re-applying passes the check.

## keep-uploads-on-user-delete.sh

`migrations/20261105180000_keep_uploads_on_user_delete.sql` on databases of its own, run last by `run.sh` or
alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/keep-uploads-on-user-delete.sh

It applies every earlier migration and the contributor paste files as live has them (through
delete_account_refuse_uploads), then `../apply/20261105180000_keep_uploads_on_user_delete_apply.sql` twice
(the second run must stop and change nothing), and runs `…_check.sql`: its rolled-back behaviour part must
raise nothing and leave no row behind, and its 3 read-only rows must be `t`. The behaviour part deletes an
account's user, an anonymous phone's user and a contributor row directly, and each ride stays with its
point batch, hinto and use, unlinked and marked with its typed words cleared, while the person's own rows go;
`delete_my_account(false)` leaves what it left before; a claim still moves a phone's ride to the account,
linked, and deleting the phone's user afterwards changes none of it. Then
`20261105090000_delete_account_refuse_uploads_check.sql` runs again over it. On a second database, without
delete_account_keep_uploads, the apply refuses and writes no ledger row. On a third, apply then revert twice
leaves the schema as before, and re-applying passes the check. Without the trigger the check fails at its
first step.

## lock-map-tables.sh

`migrations/20261105190000_lock_map_tables.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/lock-map-tables.sh

It applies every earlier migration and the review paste files as live has them (through draft_published),
then `../apply/20261105190000_lock_map_tables_apply.sql` twice (the second run must stop and change nothing),
and runs `…_check.sql`: its rolled-back behaviour part (every direct insert, update and delete on route,
route_variant, stop and route_stop refused for an editor; reads kept; a hotspot claimed and published, a route
unpublished and published back, a take-down and put-back) must raise nothing and leave no row behind, and its
4 read-only rows must be `t`. Then `draft-published-race.sh`, `concurrency-0022.sh`, `deadlock-0022.sh` and
`studio-drafts.sh`, which change the map only through the draft functions, run again over it. On a second
database, without draft_published, the apply refuses and writes no ledger row. On a third, apply then revert
twice leaves the schema as before, and re-applying passes the check.

## drop-dead-weight.sh

`migrations/20261105200000_drop_dead_weight.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/drop-dead-weight.sh

It applies every earlier migration with the paste files as live has them (the review flow through
draft_published, the contributor flow through keep_uploads_on_user_delete), then proves the apply refuses,
changing nothing, while `gps_session` has a row or a route has a `short_name`. Then
`../apply/20261105200000_drop_dead_weight_apply.sql` twice (the second run must stop and change nothing), and
`…_check.sql`: its rolled-back behaviour part (`delete_my_account(false)` deletes the person and keeps the ride
unlinked, anything but false is still refused, a route is published and read whole without the two columns)
must raise nothing and leave no row behind, and its 5 read-only rows must be `t`. Then
`20261105180000_keep_uploads_on_user_delete_check.sql` runs again over it. On a second database, without
keep_uploads_on_user_delete, the apply refuses and writes no ledger row. On a third, apply then revert twice
leaves the schema as before, line for line once the dumps are sorted (the two columns come back at the end of
`route`), and re-applying passes the check.

## waitlist-end.sh

`migrations/20261210120000_stop_waitlist_writes.sql` and `migrations/20261210120100_drop_waitlist.sql` on
databases of their own, run by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/waitlist-end.sh

Each database starts from `bootstrap.sql` and the waitlist as the live project has it (its paste file, and two
emails). Stop is applied twice (the second run must stop and change nothing), its check's rolled-back part must
raise nothing and its 6 read-only rows be `t`, and both emails must still be there; reverted twice, the old
function's role adds again, and re-applying passes the check. Stop must refuse a database with no list, with no
`waitlist` ledger row, or with a function (plpgsql or `BEGIN ATOMIC`), view or trigger that could still reach the
list, and must drop a rule (policy) on it. The drop must refuse before stop is applied, with its line still
`'no'`, and as the bare migration file; with `'yes'` the list goes, its 2 rows are `t`, a second run stops and
stop's revert refuses; reverted twice the table is back, empty and closed, and stop's check passes on it.

## many-terminals.sh

`migrations/20261215090000_many_terminals_per_place.sql` on databases of its own, run by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/many-terminals.sh

Each database is built as live had it before the migration, from `ledger.sh`'s list up to it. Then a second approved terminal at a
place is refused by `stop_terminal_place_unique`, and the apply refuses, changing nothing, while that index is
missing. The apply runs twice (the second run must stop and change nothing); a second terminal at the place is
then let in, `refusal()` answers `refused` for the old index, and `…_check.sql`'s rolled-back part (three
terminals at one place, one published from a draft, one taken down and put back) must raise nothing and its 6
read-only rows be `t`. On a second database the revert refuses while two terminals share a place, naming it and
changing nothing; with one gone it runs twice, the schema equals one the migration never touched, a second
terminal is refused again, and re-applying passes the check.

## contributor-consent.sh

`migrations/20261223090000_contributor_consent.sql` on databases of its own, run by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/contributor-consent.sh

Each database is built as live had it before the migration. The first holds a living account's ride and one left by a
deleted account, its note still there. The count file must count it, and the apply must change nothing while a function
it replaces is not the snapshot's, or while a table it changes is busy. Then it runs twice (the second run must stop),
the clean-up must have touched the deleted account's ride alone, `…_check.sql` must pass (11 rows), and so must the
check of `keep_uploads_on_user_delete`, whose function it replaces; anon may run nothing and `backup_reader` reads the
new table. On the second, a ride takes a choice only if it began after the choice was turned on, and two calls at the
same moment are run in both orders where both can happen: a ride being saved against withdrawing, deleting the rides
and turning a choice off; one phone turning selling off against another turning training on, which must leave selling
off; a claim against withdrawing; an editor's use of a ride against withdrawing. On the third the revert refuses over
an answer and over a marked ride; with neither it runs twice, the schema equals one the migration never touched, no
ride is lost, and re-applying passes the check.

## entry-points.sh

`migrations/20261223100000_box_bound_and_entry_points.sql` on databases of its own, run by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/entry-points.sh

Each database is built as live had it before the migration. The apply must change nothing while a function it replaces
is not the snapshot's, or while `stop` is busy; then it runs twice (the second run must stop), `publish-reads.sql` must
answer the same rows as before it, and `…_check.sql` must pass (6 rows): the studio already out leaves both fields
alone, a bound is refused on train and ferry stations, and entrances are held to their line. anon may run nothing and
`backup_reader` reads the new table. The studio's own code then reads a box with a bound and a station with an entrance,
as its list does and as Edit opens the drafts unpublishing leaves (`unpublished-drafts.mjs`). On a second database the revert refuses over a bound, over an entry point and over a draft that
holds them; with none it runs twice, the schema equals one the migration never touched, and re-applying passes the
check.

## schema-snapshot.sh

`../schema/snapshot.sql` is the `public` and `private` schemas as the live project has them, in one file:
tables, columns, indexes, functions as they stand after every copy, triggers, row-security policies and
grants, and no rows. It ends having to read three migrations to know what one function does now (review M5,
M6). It is never applied.

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/schema-snapshot.sh           # check, run last by run.sh
    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/schema-snapshot.sh --write   # rewrite

The script builds a database from every migration the ledger lists, in the ledger's order (not the file
names' order), each through its paste file where it has one, as the owner applied it. It then dumps the two
schemas (`pg_dump --schema-only --no-owner`). The check fails when the snapshot differs. When a migration is
recorded as applied, add it to `APPLIED` in `ledger.sh` and rewrite the snapshot in the same change. The
contributions preview (`scripts/preview/contributions-db.sh`) builds from the same list. A
migration not yet applied stays out until it is.

It is rebuilt here, not read from the live project, so it has what the migrations made. It does not have
what Supabase adds around them, such as Supabase's own schemas.

Before it compares, the script runs `anon-functions.sql` on the same database: the functions in `public`
and `private` that `anon` may run, trigger functions aside. It should list none, and the script fails on
any row. A project gives each new function in `public` to `anon` by default, and `bootstrap.sql` does the
same, so a migration that makes a function takes it back from `anon` by name (taking it back from `PUBLIC`
alone leaves `anon` with it). A function `anon` is meant to run is listed in `anon-functions.sql` with the
reason.

## retire-review-steps.sh

`migrations/20261110190000_retire_review_steps.sql` on databases of its own, run last by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/retire-review-steps.sh

It applies every earlier migration and the review paste files as live has them (through
draft_published), then `../apply/20261110190000_retire_review_steps_apply.sql` twice (the second run
must stop and change nothing), and runs `…_check.sql`: its rolled-back behaviour part (no direct update
of a draft; save_draft still saves and names its saver; publish_draft still publishes) must raise
nothing and leave no row behind, and its 4 read-only rows must be `t`. `draft-published-race.sh` runs
again over it. On a second database, without draft_published, the apply refuses and writes no ledger
row. On a third, apply then revert twice leaves the schema as before, and re-applying passes the check.

## drop-inert-write-policies.sh

`migrations/20261112100000_drop_inert_write_policies.sql` on databases of its own, run by `run.sh` or alone:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/drop-inert-write-policies.sh

It builds the database as live has it through draft_published, lock_map_tables and retire_review_steps,
takes the publish's reads as `anon` (`publish-reads.sql`: the columns, filters and order
`scripts/publish/read-database.mjs` asks for), then applies
`../apply/20261112100000_drop_inert_write_policies_apply.sql` twice (the second run must stop and change
nothing). The same reads must give the same rows, and the schema must differ by the twelve policies alone.
`…_check.sql` then runs: its rolled-back part (every direct write refused for anon, an account that is no
editor and an editor; the reads unchanged; the draft functions still publishing, unpublishing, taking down
and putting back) must raise nothing and leave no row behind, and its 5 read-only rows must be `t`.
`draft-published-race.sh` runs again over it. On a second database the apply refuses without
lock_map_tables, and again while an app role holds a write grant, changing nothing. On a third, apply then
revert twice leaves the schema as before, and re-applying passes the check.

## close-map-reads.sh

`migrations/20261224090000_publish_reader.sql` and `migrations/20261224090100_close_map_reads.sql` on databases of their
own, run by `run.sh` or alone (on a server `signup-hook.sh` has run on, and without the review preview's `para_preview`,
which holds the same role):

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/close-map-reads.sh

It builds the database as live has it, with a small map. close_map_reads must refuse, changing no right and no ledger
row: without publish_reader, without the owner's `'yes'`, over a policy its undo would not put back, over a
publish_reader that reads other rows than the publish does, and while a table is busy. publish_reader, applied, must
change no grant, policy or read of anyone else's; its check must pass; and the columns it may read must be the ones the
publisher asks for (`publish-reader.mjs`, which hands over the publisher's own SQL). close_map_reads is then applied, its
check must pass, the publishable key must be refused, and the publisher's rows, an editor's every row and column, and the
backup's must be what they were. On a second database, publish_reader's undo must refuse under close_map_reads; each undo
runs twice, last first, and leaves the schema as before; re-applying passes the checks.

That the REST API and the publisher's SQL give byte-identical files is `tests/e2e/review-publication-test.mjs`'s to show,
on the review preview.

## signboard-library.sh

`migrations/20261224100000_signboard_library.sql` and the paste file that brings the old signboards in
(`apply/20261224110000_old_signboards_apply.sql`) on databases of their own, run by `run.sh` or alone, on a
fresh server too:

    PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/signboard-library.sh

It builds the database as live has it, with the hotspots the old signboards name but one, and a route that lists one of
their files. The apply runs twice (the second run must stop), `…_check.sql` must pass (7 rows) and leave nothing behind,
anon may run nothing new, and of two editors sending one picture at the same moment the second is refused. The old
signboards then come in: 23 with 39 files, the hotspot that is gone left out, no route touched, and a second run changing
nothing; run again over an editor's changes, it keeps them, and its check is true with a picture an editor added first. `publish_reader` reads neither table and `backup_reader`
both. On a second database each undo refuses while it would lose an editor's work, then runs twice; the schema equals one
the migration never touched, and re-applying passes the check.
