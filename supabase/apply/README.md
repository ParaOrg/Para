# Applying 0018 to the live project

Three files, each pasted whole into the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `0018_apply.sql` | One transaction: checks 0021 is applied, records what `anon` reads, applies `migrations/0018_review.sql` (carried unchanged; `verify/run.sh` checks the copy), checks `anon` reads exactly the same rows, that no other read rule would show a taken-down row, and that the three uniqueness indexes are 0018's, then writes the ledger row `0018_review`. Any failed check raises and nothing is changed, ledger included. Safe to run twice. |
| `0018_check.sql` | Read-only, one row per check; every `ok` should be `t`. Rows 3 and 4 (every route/hotspot approved) hold until the studio takes something down. |
| `0018_revert.sql` | One transaction: undoes 0018 and removes its ledger row. Refuses, changing nothing, once a row is taken down or a draft is kept. |

## Steps

1. Run `0018_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `0018_check.sql`: 13 rows, all `ok = t`.
3. Check what the publish reads, with the publishable key (the session that
   wrote this can do it): row counts through the API must be unchanged.
   Before 0018 (2026-10-18): 10 routes, 20 directions, 103 hotspots, 256
   links, 0 Ikot.
4. Regenerate `src/shared/types/database.types.ts` and add the ledger version
   to `migrations/README.md`.

## Recovery

- Apply failed: nothing changed. Read the message; each names what it found.
- Applied, and the studio or the publish misbehaves: run `0018_revert.sql`.
  It puts the schema back exactly as 0021 left it (`verify/run.sh` compares a
  schema dump before and after) and deletes the ledger row. No data row is
  lost: 0018 only adds columns, tables, triggers, indexes and read rules.
- Once a takedown or draft exists, the revert refuses: undoing would publish
  what was taken down and drop the drafts. Put the rows back (status
  `approved`) and settle the drafts first.

## While it runs

The `alter table` statements lock `route`, `route_variant`, `stop` and
`route_stop` for a moment (small tables, no rewrite). The public map reads
published files, not the database, so commuters see nothing; an editor saving
at that moment waits for it.

# Applying 0022 to the live project

0018 must already be applied (it is, ledger `20261018054405`). Three files,
each pasted whole into the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `0022_apply.sql` | One transaction: checks 0018 is applied, applies `migrations/0022_draft_ops.sql` (carried unchanged; `verify/run.sh` checks the copy), checks the seven review functions exist and `anon` cannot run them, then writes the ledger row `0022_draft_ops`. Any failed check raises and nothing is changed. Safe to run twice. Adds functions and one trigger only; no table or row changes. |
| `0022_check.sql` | Read-only, 10 rows, all `ok` should be `t`. Privileges are read with `has_function_privilege`, which counts PUBLIC and inherited grants: `anon` and PUBLIC execute nothing, `authenticated` executes the seven review functions but none of the eight helpers. |
| `0022_revert.sql` | One transaction: drops the seven functions, the eight private helpers and the link trigger, and removes the ledger row. Touches no data. Safe to run twice. |

## Steps

1. Run `0022_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `0022_check.sql`: 10 rows, all `ok = t`.
3. Tell the session; it checks through the API that `anon` gets refused by the
   functions and the public row counts are unchanged, then regenerates
   `src/shared/types/database.types.ts` and records the ledger version.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and something misbehaves: run `0022_revert.sql`. `verify/run.sh`
  checks the schema afterwards matches 0018 alone and that 0022 re-applies.
  Drafts and takedowns are 0018's tables and are kept. Undo 0022 before ever
  undoing 0018.
- The studio does not call these functions yet, so neither applying nor
  reverting changes what an editor or commuter sees today.

# Applying the contributions migration to the live project

**Applied live 2026-10-19** (ledger `20261019144009`, the paste file from #289's branch); the check returned 10/10 true. Do not reapply. Applying it creates the
tables only: no phone can upload until anonymous sign-ins and CAPTCHA
(Turnstile) are turned on in Supabase Auth, a separate owner step, and the studio's
Turnstile sign-in must ship before CAPTCHA is turned on project-wide.

| File | What it does |
| --- | --- |
| `20261019125900_contributions_apply.sql` | One transaction: checks the editor check (0005) exists, anon cannot write routes (0017), and it has not run; applies `migrations/20261019125900_contributions.sql` (carried unchanged; `verify/contributions.sh` checks the copy); checks row security and that anon reaches nothing; writes the ledger row `contributions`. A second run stops at the first check and changes nothing. Adds tables, functions and triggers; touches no route data. |
| `20261019125900_contributions_check.sql` | Read-only, 10 rows, all `ok` should be `t`. |
| `20261019125900_contributions_revert.sql` | One transaction: drops the four tables, `save_contribution` and the five private helpers, and removes the ledger row. Refuses while any contribution is stored, since that would delete phones' recordings. Safe to run twice. |

## Steps

1. Run `20261019125900_contributions_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261019125900_contributions_check.sql`: 10 rows, all `ok = t`.
3. Regenerate `src/shared/types/database.types.ts` in the classic format, and record the
   ledger version in `migrations/README.md`.

## Recovery

- Applied, and nothing has been uploaded: run `20261019125900_contributions_revert.sql`.
  `verify/contributions.sh` checks the schema afterwards matches the schema before, and that it re-applies.
- Applied, and phones have uploaded: the revert refuses. Decide with the owner what happens to those recordings first.

# Applying reviewed_draft_approval to the live project

**Applied live 2026-10-20** (ledger `20261020034722`; check 6/6 true). Do not reapply. It was needed before the studio saved as drafts: the review screens approve with `approve_reviewed_draft`,
which checks the reviewer approves exactly the draft version they compared, and
settle a conflict with `refresh_draft_base`. Adds two functions; changes no
table, row or existing function.

| File | What it does |
| --- | --- |
| `20261018112757_reviewed_draft_approval_apply.sql` | One transaction: checks 0022 is applied; applies the migration (carried unchanged; `verify/run.sh` checks the copy); checks both functions are definers with a pinned path that only signed-in users can call; writes the ledger row `reviewed_draft_approval`. Safe to run twice. |
| `20261018112757_reviewed_draft_approval_check.sql` | Read-only, 6 rows, all `ok` should be `t`. |
| `20261018112757_reviewed_draft_approval_revert.sql` | Drops the two functions and the ledger row. No data touched. Safe to run twice. |

## Steps

1. Run `20261018112757_reviewed_draft_approval_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261018112757_reviewed_draft_approval_check.sql`: 6 rows, all `ok = t`.
3. Send the ledger version (`select version from supabase_migrations.schema_migrations where name = 'reviewed_draft_approval'`) so it is recorded in `migrations/README.md`.

# Applying contribution_use to the live project

**Not applied live.** The contributions migration must already be applied (it
is, ledger `20261019144009`). It adds one table and the block, unblock and
retention functions; no route data and no stored contribution is touched. Three
files, each pasted whole into the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261022090000_contribution_use_apply.sql` | One transaction: checks `contributions` is in the ledger and this has not run; applies `migrations/20261022090000_contribution_use.sql` (carried unchanged; `verify/contribution-use.sh` checks the copy); checks row security is on, `anon` holds nothing, `public.block_contributor` / `unblock_contributor` are definers with a pinned path that only signed-in users can run, and the five private helpers are run by no API role; writes the ledger row `contribution_use`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261022090000_contribution_use_check.sql` | Read-only, 8 rows, all `ok` should be `t`. Privileges are read with `has_table_privilege` / `has_function_privilege`, which count PUBLIC and inherited grants. `authenticated` holds select, insert and delete on `contribution_use` (the three policies only let an editor through) and never update. |
| `20261022090000_contribution_use_revert.sql` | One transaction: drops the two public functions, the five private helpers and the table, and removes the ledger row. Refuses, changing nothing, while `contribution_use` has rows or any contributor is blocked. Monthly pieces made by `add_months` are left. Safe to run twice. |

## Steps

1. Run `20261022090000_contribution_use_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261022090000_contribution_use_check.sql`: 8 rows, all `ok = t`.
3. Regenerate `src/shared/types/database.types.ts` in the classic format, and record the
   ledger version (`select version from supabase_migrations.schema_migrations where name = 'contribution_use'`) in `migrations/README.md`.
4. The ticket-08 phone checklist, with two test phones A and B and the publishable key
   (anonymous sign-in on, `.scratch/contribute/issues/08-contributor-tables.md`):
   a save, a resend (`already saved`), B cannot read A's, over-cap and out-of-range
   recordings refused, the 21st in 24 hours refused; an editor blocks A
   (`select public.block_contributor('<id>', 'note')` as an editor) and A's next save is refused,
   A cannot unblock itself; A deletes its recordings and its contributions, points, hintos
   and uses are gone; `private.retire_month(month, 0)` on a test month inside `begin; … rollback;`.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and nothing is stored in `contribution_use`: run `20261022090000_contribution_use_revert.sql`.
  `verify/contribution-use.sh` checks the schema afterwards matches the schema before, and that it re-applies.
- Uses stored, or a phone blocked: the revert refuses. Unblock the phone, and decide with the owner what happens to the labels first.

## Monthly and yearly steps

The retention functions are run by hand in the SQL editor, never by a phone or an editor:
`select private.retire_month(date '2026-10-01');` from November 2028, then each month;
`select private.add_months(12);` once a year. See the migration's header.

# Applying signup_hook to the live project

**Applied live on 2026-10-23** (ledger `20261023035741`, check 8/8 true). Anonymous sign-ins fail with 422 on `/auth/v1/signup`
while "Allow new users to sign up" is off, so a phone cannot sign in. Sign-ups
must go on, but first this hook must refuse every sign-up that is not
anonymous, or anyone could make an email account. It adds one function in
`private` and a schema grant; no table or row is touched. Three files, each
pasted whole into the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261023090000_signup_hook_apply.sql` | One transaction: checks it has not run and `supabase_auth_admin` exists; applies `migrations/20261023090000_signup_hook.sql` (carried unchanged; `verify/signup-hook.sh` checks the copy); calls the function with an anonymous and an email event and checks only `supabase_auth_admin` can run it; writes the ledger row `signup_hook`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261023090000_signup_hook_check.sql` | Read-only, 8 rows, all `ok` should be `t`. Includes calling the function with two sample events. |
| `20261023090000_signup_hook_revert.sql` | One transaction: drops the function, the schema grant and the ledger row. Touches no data. Safe to run twice. |

## Steps, in this order

1. Run `20261023090000_signup_hook_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261023090000_signup_hook_check.sql`: 8 rows, all `ok = t`.
3. Dashboard, Authentication, Hooks: add a "Before User Created" hook, type Postgres, function `private.before_user_created`, then save.
4. Only then: Authentication, Sign In / Providers, turn on "Allow new users to sign up" and save.
5. Test:
   - a contributor save works from the contributor page (anonymous sign-in succeeds);
   - an email sign-up is refused. With CAPTCHA on, the call needs a Turnstile token, so this one is refused for want of it even without the hook; the hook is proved by step 2's check and by the phone signing in. To exercise the hook alone, test on a project with CAPTCHA off, or read the Auth logs. The call, expecting 403 and "Sign-ups are closed. Contributors sign in anonymously.":

         curl -s -X POST "$SUPABASE_URL/auth/v1/signup" -H "apikey: $PUBLISHABLE_KEY" -H "Content-Type: application/json" -d '{"email":"nobody@example.com","password":"a-long-test-password-1"}'

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and something misbehaves: turn "Allow new users to sign up" off, remove the hook under Authentication, Hooks, then run `20261023090000_signup_hook_revert.sql`. Do not run the revert while the hook is still selected: with the function gone every sign-up fails.
- Never turn sign-ups on before the hook is saved: until then an email account can be made.

# Applying contributor_accounts to the live project

A phone's anonymous user becomes an account with the same id, so its uploads are the account's at
once; a phone that signs in to an account made elsewhere hands its anonymous uploads over. This adds
three columns to `contributor` (name, number, when the profile was set), four public functions and a
private token table. No existing row changes, and nothing in the app calls the new functions until the
accounts code ships (`.scratch/contributor-accounts/`). Three files, each pasted whole into the SQL
editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261024090000_contributor_accounts_apply.sql` | One transaction: checks `contribution_use` is in the ledger and none of this exists yet; applies `migrations/20261024090000_contributor_accounts.sql` (carried unchanged; `verify/contributor-accounts.sh` checks the copy); checks `authenticated` cannot select or insert the phone or insert a name, the four functions are definers with a pinned path that only `authenticated` can run, and `private.claim_token` is closed to the API roles; writes the ledger row `contributor_accounts`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261024090000_contributor_accounts_check.sql` | Read-only, 9 rows, all `ok` should be `t`. |
| `20261024090000_contributor_accounts_revert.sql` | One transaction: drops the functions, the token table and the columns, and puts the table-wide grants back. Refuses, changing nothing, while any contributor has a name or number. Contributions already moved by a claim stay where they moved. Safe to run twice. |

The functions (the contract tickets 02 and 04 code against; all raise with the message first):

| Call | Who may call | Answers | Errors |
| --- | --- | --- | --- |
| `set_profile(name, phone)` | an account | nothing; the name is trimmed, 1 to 80 characters; the phone is `+639` and nine digits | `not_signed_in`, `not_an_account` (anonymous caller), `bad_name`, `bad_phone` |
| `get_profile()` | any signed-in user | one row `name, phone, profile_updated_at` (nulls before `set_profile`); zero rows without a contributor row | none |
| `begin_claim()` | an anonymous user | a token (uuid), good 10 minutes; its earlier unused tokens stop working | `not_signed_in`, `not_anonymous` (an account called it) |
| `finish_claim(token)` | an account | how many contributions moved; the same token again by the same account answers 0 | `not_signed_in`, `not_an_account`, `bad_token` (unknown, used by another account, or its anonymous user has since become an account), `token_expired` |

Name and phone: an editor's reads of `contributor` show the name and never the phone (column
privileges); an account reads its own phone only through `get_profile()`. The weekly backup role
reads the whole table, phone included, as it reads all of it (encrypted, `backup.yml`).

## Steps, in this order

1. Run `20261024090000_contributor_accounts_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261024090000_contributor_accounts_check.sql`: 9 rows, all `ok = t`.
3. Regenerate `src/shared/types/database.types.ts` in the classic format, and record the
   ledger version (`select version from supabase_migrations.schema_migrations where name = 'contributor_accounts'`) in `migrations/README.md`.
4. Dashboard, Authentication, Sign In / Providers, Email: on, **Confirm email off** (closed testing,
   no verification). Authentication, Policies: minimum password length 8. Keep anonymous sign-ins and
   CAPTCHA on: the upgrade path needs both.

Applying this alone changes nothing a phone can see. The accounts code (tickets 02 to 04 and 06) goes to
`main` only after steps 1 to 4.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and nobody has a name or number yet: run `20261024090000_contributor_accounts_revert.sql`. `verify/contributor-accounts.sh` checks the schema afterwards matches the schema before, and that it re-applies.
- Profiles stored: the revert refuses. Decide with the owner what happens to the names and numbers first.

# Applying am_i_editor to the live project

The studio asks, right after a sign-in or a restored session, whether the account is on the editor
list, and signs a contributor's account out of the studio with a notice. This adds one function,
`public.am_i_editor()`: security invoker over 0005's `private.is_editor()`, about the caller alone,
callable by `authenticated` only. No table, no policy, no row. Three files, each pasted whole into
the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261030090000_am_i_editor_apply.sql` | One transaction: checks it is not in the ledger yet, that `private.is_editor()` exists and that `authenticated` can run it (usage on `private`, execute on the function: the new function runs as the caller); applies `migrations/20261030090000_am_i_editor.sql` (carried unchanged; `verify/am-i-editor.sh` checks the copy); writes the ledger row `am_i_editor`. A failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261030090000_am_i_editor_check.sql` | Read-only, 6 rows, all `ok` should be `t`. |
| `20261030090000_am_i_editor_revert.sql` | One transaction: drops the function and its ledger row. Touches no data. Safe to run twice. |

## Steps

1. Run `20261030090000_am_i_editor_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261030090000_am_i_editor_check.sql`: 6 rows, all `ok = t`.
3. Regenerate `src/shared/types/database.types.ts`, and record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'am_i_editor';`) in
   `migrations/README.md`.
4. Sign in to the studio as yourself: you get in as before. A contributor's account is now told it
   is not an editor and signed out of the studio (the contributor page keeps its own session).

Until step 1 the studio cannot ask (the function is missing), and lets every account in as before,
with a console warning; row security refuses a non-editor's writes either way.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and the studio turns away someone it should not: run
  `20261030090000_am_i_editor_revert.sql`. The studio then lets every account in again, as before
  (`verify/am-i-editor.sh` checks the schema afterwards matches the schema before, and that it
  re-applies). Before reverting, check the account is in `private.editor`.

# Applying account_stats to the live project

The numbers for the contributor's Account page, ready before the page is designed (nothing shows
them yet). Each saved ride keeps its walked and ridden metres and seconds; each contributor's
lifetime numbers survive the 24-month retirement; `public.get_my_stats()` gives the signed-in
contributor their own, in one row. Three files, each pasted whole into the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261031090000_account_stats_apply.sql` | One transaction: checks `contributor_accounts` is in the ledger (`finish_claim` and `retire_month` exist) and none of this exists yet; applies `migrations/20261031090000_account_stats.sql` (carried unchanged; `verify/account-stats.sh` checks the copy); checks `get_my_stats` and `finish_claim` are definers with a pinned path that only `authenticated` can run, the private helpers and `private.contributor_retired_totals` are closed to the API roles, and `save_contribution` still runs as the caller; writes the ledger row `account_stats`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261031090000_account_stats_check.sql` | Part one adds test phones, an account and rides, proves the behaviour (the split saved and refused, each user's own stats only, anon refused, a hidden ride left out, retiring a 2024 test month leaves every number the same and carries nothing twice, a deleted ride no longer counts, a claim moves the retired totals), and rolls all of it back; it raises `FAILED: ...` on the first wrong result. Part two is read-only: 9 rows, all `ok` should be `t`. |
| `20261031090000_account_stats_revert.sql` | One transaction: drops `get_my_stats`, the helpers, the table and the four columns, and puts `save_contribution`, `retire_month` and `finish_claim` back as their migrations made them. Refuses, changing nothing, while any contribution holds a split or any contributor has retired totals. Safe to run twice. |

## Order

1. `contributor_accounts` first: the apply refuses without it.
2. This migration, **before** the app that sends `walk_m`, `ride_m`, `walk_s` and `ride_s` ships.
   Today's `save_contribution` reads only the keys it names and ignores the rest, so that app saves
   either way; applied late, its rides saved in between simply keep no split (null).
3. Apps already in the field keep saving after it: the four keys are optional, and a missing one is
   stored as null.

## Steps

1. Run `20261031090000_account_stats_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261031090000_account_stats_check.sql`: part one ends with `ROLLBACK` and no `FAILED`;
   part two gives 9 rows, all `ok = t`.
3. Regenerate `src/shared/types/database.types.ts`, and record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'account_stats';`) in
   `migrations/README.md`.

The monthly `select private.retire_month(...)` is run as before; it now adds each contributor's
numbers for the month to their retired totals first.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and no ride has a split and nobody has retired totals yet: run
  `20261031090000_account_stats_revert.sql`. `verify/account-stats.sh` checks the schema afterwards
  matches the schema before, and that it re-applies.
- Splits or retired totals stored: the revert refuses. Decide with the owner first: dropping them
  loses numbers that cannot be made again.

# Applying delete_my_account to the live project

Account settings → Delete account. This adds one function, `public.delete_my_account()`: a
definer with a pinned path, callable by `authenticated` only. It deletes the caller's own auth user
(`auth.uid()`); the foreign keys already in place take their contributor row, contributions with
their points, hintos and uses, retired totals and claim tokens with it. Its own `gps_session` rows go
too. A user already gone (an earlier call's answer was lost) is answered as deleted. It refuses an
anonymous phone, an editor (the owner removes editors) and an account that still owns rows of the
map. It also changes `private.contribution_hide_stamp` so `hidden_by` may go to null once that user
is gone: a former editor who hid uploads can be deleted (before, the trigger wrote the dead id
back and the delete failed). No table, no policy, no row changes. Three files, each pasted whole into the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261031100000_delete_my_account_apply.sql` | One transaction: checks `account_stats` is in the ledger, this is not, `private.is_account()` and `private.is_editor()` exist, and `postgres` may delete from `auth.users`; applies `migrations/20261031100000_delete_my_account.sql` (carried unchanged; `verify/delete-my-account.sh` checks the copy); checks the function is a definer with a pinned path for `authenticated` only; writes the ledger row `delete_my_account`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261031100000_delete_my_account_check.sql` | Part one adds seven test users with a row in every table and proves the behaviour, then rolls all of it back; it raises `FAILED: ...` on the first wrong result. It proves an account deletes itself and only itself, with every row of theirs gone, counted by the ids taken before; a token it used keeps `claimed_by` null; a second call answers as deleted; anon cannot call it; an anonymous phone, an editor and an owner of a map row are refused and keep everything; and a former editor who hid an upload is deleted while the upload stays hidden. Part two is read-only: 5 rows, all `ok` should be `t`. |
| `20261031100000_delete_my_account_revert.sql` | One transaction: drops the function, puts `private.contribution_hide_stamp` back as it was, and removes the ledger row. Accounts already deleted stay deleted. Safe to run twice. |

## Steps

1. `account_stats` first: the apply refuses without it.
2. Run `20261031100000_delete_my_account_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
3. Run `20261031100000_delete_my_account_check.sql`: part one ends with `ROLLBACK` and no `FAILED`;
   part two gives 5 rows, all `ok = t`.
4. Regenerate `src/shared/types/database.types.ts`, and record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'delete_my_account';`) in
   `migrations/README.md`.

Apply it before the app's Delete account ships: until then the call answers that the function does
not exist, and nothing is deleted.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and Delete account must be withdrawn: run `20261031100000_delete_my_account_revert.sql`.
  `verify/delete-my-account.sh` checks the schema afterwards matches the schema before, and that it
  re-applies. An account already deleted cannot be brought back.

# Applying contribution_fare to the live project

The fare a contributor paid, stored with each recording and added up in their stats, and two more
vehicle kinds, E-Jeep and UV Express, which the owner's Account design counts. The app does not ask
for the fare yet (the save form will, once its question is designed), and its ride-kind picker gains
the two kinds only after this is applied: a phone sending one before would have the whole ride
refused. `contribution.vehicle` may also be `e_jeep` or `uv_express`; the retired totals and
`get_my_stats()` count them as `e_jeep_rides` and `uv_express_rides`. `contribution.fare_php`
(numeric(7,2), 0 to 2000, null when not given) is read by `save_contribution` as an optional key,
the retired totals gain `fare_php_total` and `fare_recordings`, and `get_my_stats()` returns both
(live recordings with a fare plus the retired carry, and how many recordings that is). Three files,
each pasted whole into the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261031110000_contribution_fare_apply.sql` | One transaction: checks `account_stats` is in the ledger and this is not; applies `migrations/20261031110000_contribution_fare.sql` (carried unchanged; `verify/contribution-fare.sh` checks the copy); checks `get_my_stats` is a definer with a pinned path for `authenticated` only, the private helpers stay closed to the API roles, and `save_contribution` still runs as the caller; writes the ledger row `contribution_fare`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261031110000_contribution_fare_check.sql` | Part one adds a test phone and its rides, proves a kind from before still saves, an E-Jeep and a UV Express ride save, a kind that is not one is refused, a payload without a fare saves with none, a fare saves, a negative, an over-2000 and an unreadable fare are refused, and the stats add up fares and count the new kinds, live and retired alike, the same after retiring two months in turn, then rolls all of it back; it raises `FAILED: ...` on the first wrong result. Part two is read-only: 7 rows, all `ok` should be `t`. |
| `20261031110000_contribution_fare_revert.sql` | One transaction: drops the five columns, puts the vehicle check back to the six kinds from before, and puts `save_contribution`, `ride_totals`, `add_retired_totals` and `get_my_stats` back as `account_stats` made them. Refuses, changing nothing, while any contribution holds a fare or is an E-Jeep or UV Express ride, or any retired totals count one. Safe to run twice. |

## Steps

1. `account_stats` first, with its own check: the apply refuses without it, and account_stats'
   check reads `get_my_stats` as it was before this.
2. Run `20261031110000_contribution_fare_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
3. Run `20261031110000_contribution_fare_check.sql`: part one ends with `ROLLBACK` and no `FAILED`;
   part two gives 7 rows, all `ok = t`.
4. Regenerate `src/shared/types/database.types.ts`, and record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'contribution_fare';`) in
   `migrations/README.md`.

Apps in the field keep saving: they send no fare, and none is stored. Only after step 4 may the
contributor builder add E-Jeep and UV Express to the ride-kind picker.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and no fare is stored yet: run `20261031110000_contribution_fare_revert.sql`.
  `verify/contribution-fare.sh` checks the schema afterwards matches the schema before, and that it
  re-applies.
- Fares stored: the revert refuses. Decide with the owner first: dropping them loses what
  contributors entered.

# Applying delete_account_keep_uploads to the live project

Delete account keeps the uploads by default (the owner, 2026-11-01). This replaces
`public.delete_my_account()` with `public.delete_my_account(delete_uploads boolean default true)`:

- **`false`:** the person goes (their auth user, contributor row with name and number, retired totals,
  claim tokens and `gps_session` rows). Their contributions stay, with their points, hintos and uses,
  unlinked (`contributor_id` null), marked in a new column, `contribution.unlinked` (a yes or no, not a
  time, so one person's rides are not grouped by a shared stamp), with the words they typed cleared.
- **`true`, or no argument:** exactly as before, so the app already on phones keeps doing what it says.

Either way, GoTrue's audit log entries about the user (`auth.audit_log_entries`, which name them by
email) go too, and their rows are locked first so an upload committing meanwhile is kept, not lost.
`private.retire_month` also takes a ride marked `unlinked`, and clears the mark as it retires the ride.
Without that, a kept ride would look already retired and never have its ends cut at 24 months.
Same refusals as before. One column, no row changes. Three files, each pasted whole into the SQL
editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261101090000_delete_account_keep_uploads_apply.sql` | One transaction. Checks `delete_my_account` is in the ledger and this is not, `unlinked` does not exist yet, `retire_month` and `carry_retired_month` exist, and `postgres` may lock and delete `auth.users` rows and delete from `auth.audit_log_entries`. Applies `migrations/20261101090000_delete_account_keep_uploads.sql` (carried unchanged; `verify/delete-account-keep-uploads.sh` checks the copy). Checks the zero-argument function is gone, the new one is a definer with a pinned path for `authenticated` only with its default, no ride is marked, no API role may update the column, and `retire_month` takes kept rides. Writes the ledger row `delete_account_keep_uploads`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261101090000_delete_account_keep_uploads_check.sql` | Part one adds nine test users with a row in every table, proves the behaviour, then rolls all of it back; it raises `FAILED: ...` on the first wrong result. With no argument and with `true` an account goes with every upload, as before. With `false` the person goes, the uploads stay unlinked and marked with their typed words cleared, and no row names them: every foreign key column to a user or contributor, read from the catalogue, and the audit log. Another contributor cannot read a kept ride; an editor can; a phone cannot insert one of its own marked kept. Retries answer as deleted. The usual refusals hold with either answer. A former editor's hidden upload stays hidden. With the real 24-month guard, `retire_month` leaves this month's kept ride alone, retires it once moved to a 2024 month, and skips it on a second run. Part two is read-only: 7 rows, all `ok` should be `t`. |
| `20261101090000_delete_account_keep_uploads_revert.sql` | One transaction: puts back `delete_my_account()` and `retire_month` as they were, drops `contribution.unlinked`, removes the ledger row. Refused while any ride was kept from a deleted account: without the column, `retire_month` would take it for one already retired. Safe to run twice. |

## Steps

1. `delete_my_account` first: the apply refuses without it.
2. Run `20261101090000_delete_account_keep_uploads_apply.sql`. It ends with `COMMIT`; an error means
   nothing changed.
3. Run `20261101090000_delete_account_keep_uploads_check.sql`: part one ends with `ROLLBACK` and no
   `FAILED`; part two gives 7 rows, all `ok = t`.
4. Regenerate `src/shared/types/database.types.ts` (`delete_my_account` gains `delete_uploads?: boolean`;
   `contribution` gains `unlinked`), and record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'delete_account_keep_uploads';`)
   in `migrations/README.md`.

The app on phones keeps working through it: its call has no argument, which means `true`. The new
screen's "Also delete my uploaded routes" ships after this is applied.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261101090000_delete_account_keep_uploads_revert.sql`.
  `verify/delete-account-keep-uploads.sh` checks the schema afterwards matches the schema before, and
  that it re-applies. If anyone has already kept their uploads, the revert refuses: decide with the
  owner first whether to retire those rides or delete them.

# Applying delete_account_refuse_uploads to the live project

Deleting an account never deletes the uploads (the owner, 2026-11-04). This keeps
`public.delete_my_account(delete_uploads boolean default true)` with the same signature and default,
so the types do not change, and makes its first check, before it locks or changes anything:

- **`false`:** exactly as `delete_account_keep_uploads`: the person goes, the uploads stay unlinked.
- **`true`, null or no argument:** refused with SQLSTATE `P0001`, message
  `delete_uploads_refused: only delete_uploads => false deletes an account; nothing was changed`. The
  account stays whole. The contributor app 0.2.0 sends `true` when its "Also delete my uploaded routes"
  switch is on, and older versions send no argument; both show their usual "couldn't delete", so
  nobody is told their uploads were deleted when they were not.

Same refusals as before for `false`. No table, no row changes. Three files, each pasted whole into the
SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261105090000_delete_account_refuse_uploads_apply.sql` | One transaction. Checks `delete_account_keep_uploads` is in the ledger with `delete_my_account(boolean)`, and this is not. Applies `migrations/20261105090000_delete_account_refuse_uploads.sql` (carried unchanged; `verify/delete-account-refuse-uploads.sh` checks the copy). Checks there is one `delete_my_account`, a definer with a pinned path for `authenticated` only, defaulting to `true`, whose refusal comes before its first lock. Writes the ledger row `delete_account_refuse_uploads`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261105090000_delete_account_refuse_uploads_check.sql` | Part one adds seven test users with a row in every table, proves the behaviour, then rolls all of it back; it raises `FAILED: ...` on the first wrong result. No argument, `true` and null are each refused with `P0001 delete_uploads_refused`, and the account keeps everything; the refusal comes before the others (no caller, an anonymous phone, an editor, a map owner). With `false` the usual refusals hold, and an account goes while its upload stays unlinked and marked, its typed words cleared; a retry answers as deleted. anon cannot call it. Part two is read-only: 5 rows, all `ok` should be `t`. |
| `20261105090000_delete_account_refuse_uploads_revert.sql` | One transaction: puts back `delete_my_account(boolean)` as `delete_account_keep_uploads` left it (so `true` or no argument deletes the uploads again) and removes the ledger row. Run it before that migration's revert, never after. Safe to run twice. |

## Steps

1. `delete_account_keep_uploads` first: the apply refuses without it. Apply both together, or this one
   right after it.
2. Run `20261105090000_delete_account_refuse_uploads_apply.sql`. It ends with `COMMIT`; an error means
   nothing changed.
3. Run `20261105090000_delete_account_refuse_uploads_check.sql`: part one ends with `ROLLBACK` and no
   `FAILED`; part two gives 5 rows, all `ok = t`.
4. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'delete_account_refuse_uploads';`)
   in `migrations/README.md`. The types do not change.

Both are applied live (2026-11-05). The new contributor app always sends `delete_uploads: false`,
which fails without `delete_account_keep_uploads`.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261105090000_delete_account_refuse_uploads_revert.sql`.
  `verify/delete-account-refuse-uploads.sh` checks the schema afterwards matches the schema before, and
  that it re-applies.

# Applying review_rules to the live project

**Applied live 2026-11-05** (ledger `20261105042846`) from its paste file; its check passed. Do not reapply. The review step's rules, findings studio-03, studio-08 and studio-09
(`.scratch/codebase-review/studio.md`), approved by the owner on 2026-11-05:

- **Approvals write only the links that changed.** A link the draft keeps as it is (same direction,
  hotspot and sequence) is not touched, so it moves no neighbour's revision. That ends the false
  "Approved data changed" on drafts of every hotspot a route passes (and every route through a hotspot).
  Same rows and same codes as before.
- **Keep rebuilds a hotspot draft's links.** "Keep draft for a new review" (`refresh_draft_base`) takes a
  hintuan's links from the links the approved directions have to it now, and keeps a terminal's ticked
  links, adding the ikot that pass it now. Only when the draft keeps the approved outline and station
  line: a draft that moves them keeps its own list, as before. Route drafts are kept as before.
- **Editors change only a draft's content.** `authenticated` updates `payload`, `status`, `submitted_at`
  and `note` only; `draft_update` no longer lets a direct update leave a draft without its maker.
- **Only the maker discards a draft.** `discard_draft` answers `not_your_draft` for another editor's
  draft (the studio shows "Only the editor who made this draft can discard it. Nothing was changed.");
  `draft_delete` is the maker's only. A draft whose maker's account is gone can be discarded by any
  editor.

No table, no row changes. Three files, each pasted whole into the SQL editor as `postgres`:

| File | What it does |
| --- | --- |
| `20261105120000_review_rules_apply.sql` | One transaction. Checks `0022_draft_ops`, `reviewed_draft_approval` and `draft_update_own` are in the ledger, and this is not. Applies `migrations/20261105120000_review_rules.sql` (carried unchanged; `verify/review-rules.sh` checks the copy). Checks `authenticated` updates only the four content columns, both policies are the maker's, and the three functions are definers with a pinned path for `authenticated` only. Writes the ledger row `review_rules`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261105120000_review_rules_check.sql` | Part one adds two test editors, test routes and hotspots and their drafts, proves the behaviour, then rolls all of it back; it raises `FAILED: ...` on the first wrong result. Part two is read-only: 9 rows, all `ok` should be `t`. |
| `20261105120000_review_rules_revert.sql` | One transaction: puts back `approve_draft` and `discard_draft` as 0022 wrote them, `refresh_draft_base` as reviewed_draft_approval wrote it, the table-wide update grant, `draft_update` as draft_update_own left it and `draft_delete` as 0018 did, and removes the ledger row. Touches no data. Safe to run twice. |

## Steps

1. Run `20261105120000_review_rules_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261105120000_review_rules_check.sql`: part one ends with `ROLLBACK` and no `FAILED`; part two
   gives 9 rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'review_rules';`)
   in `migrations/README.md`. The types do not change: no function's arguments or result type changed.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261105120000_review_rules_revert.sql`.
  `verify/review-rules.sh` checks the schema afterwards matches the schema before, and that it re-applies.

# Applying draft_update_makerless to the live project

**Applied live 2026-11-05** (ledger `20261105055623`) from its paste file; its check passed. Do not reapply. The owner's choice after review_rules: any editor may edit a draft whose maker's
account is gone (`editor_id` null), as `draft_update_own` allowed. review_rules had made `draft_update`'s
with check the maker's alone, which refused every direct edit of such a draft. This puts back the maker
or a maker-less draft. A draft still cannot be handed to nobody: since review_rules an editor updates
only `payload`, `status`, `submitted_at` and `note`, never `editor_id`. Deleting and discarding are
unchanged. One policy; no table, grant or row changes.

After this, `20261105120000_review_rules_check.sql` no longer passes as written: its step 9 and its row 3
expect the maker-only with check this replaces.

| File | What it does |
| --- | --- |
| `20261105130000_draft_update_makerless_apply.sql` | One transaction. Checks `review_rules` is in the ledger, and this is not. Applies `migrations/20261105130000_draft_update_makerless.sql` (carried unchanged; `verify/draft-update-makerless.sh` checks the copy). Checks `draft_update` accepts the maker or a maker-less draft and `editor_id` is still not updatable. Writes the ledger row `draft_update_makerless`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261105130000_draft_update_makerless_check.sql` | Part one adds two test editors, two hotspots and their drafts, proves the behaviour, then rolls all of it back; it raises `FAILED: ...` (or a row-security error) on the first wrong result. Part two is read-only: 4 rows, all `ok` should be `t`. |
| `20261105130000_draft_update_makerless_revert.sql` | One transaction: puts back `draft_update` as review_rules left it (the maker only in its with check) and removes the ledger row. Touches no data. Safe to run twice. |

## Steps

1. Run `20261105130000_draft_update_makerless_apply.sql`. It ends with `COMMIT`; an error means nothing
   changed.
2. Run `20261105130000_draft_update_makerless_check.sql`: part one ends with `ROLLBACK` and no error;
   part two gives 4 rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'draft_update_makerless';`)
   in `migrations/README.md`. The types do not change.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261105130000_draft_update_makerless_revert.sql`.

# Applying draft_published to the live project

**Applied live 2026-11-05** (ledger `20261105132206`) from its paste file; its check passed. Do not reapply. Production keeps working on it. The owner's decision of
2026-11-05: Draft and Published only, for routes and hotspots alike (ADR 0003's amendment).
Clean-up step 3 of `.scratch/codebase-review/database.md`, first half.

- `route` and `stop` gain `published_at`, `published_by`, `last_saved_at` and `last_saved_by`, and
  `draft` gains `last_saved_by`. Existing rows are backfilled from `status_at` and `owner_id`, which is
  **approximate**: see the migration's header. A taken-down row gets no publish date. The backfill moves
  no revision and no `updated_at`.
- `save_draft(draft, revision, payload)`: the maker's own draft or a maker-less one, at the revision read.
- `publish_draft(draft, revision)` publishes straight from a draft, with the revision check, the base
  check, the lock order and the end guards, and stamps the four columns (`published_by` is the draft's
  maker).
- `unpublish(kind, id)` takes a route or hotspot down, refusing a hotspot that ends a published route,
  and leaves a draft of it as it stands (or keeps the draft already there, rebased).
- The studio on `main` keeps working: its direct draft updates, `submit_draft` and
  `approve_reviewed_draft` keep their grants. `approve_draft` now applies a draft through the same body
  as `publish_draft` (`private.apply_draft`), and the `draft_saver` trigger names whoever changes a draft's
  payload, so the old path stamps the new columns too.

Retiring the old path is `20261110190000_retire_review_steps`, applied live on 2026-11-11.

| File | What it does |
| --- | --- |
| `20261105160000_draft_published_apply.sql` | One transaction. Checks `draft_update_makerless` is in the ledger, and this is not. Applies `migrations/20261105160000_draft_published.sql` (carried unchanged; `verify/draft-published.sh` checks the copy). Checks every row was stamped, the three functions are editors' and not anon's, and the studio on main keeps every grant it uses. Writes the ledger row `draft_published`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261105160000_draft_published_check.sql` | Part one adds two test editors, a non-editor, three places and a route, proves save, a direct update, publish, conflict, unpublish (route and hotspot), the old submit and approve, then rolls all of it back; it raises `FAILED: ...` on the first wrong result. Part two is read-only: 8 rows, all `ok` should be `t`. |
| `20261105160000_draft_published_revert.sql` | One transaction: drops the three functions, their two helpers and the `draft_saver` trigger, puts back `approve_draft`'s own body, drops the five columns and removes the ledger row. What the columns recorded since the apply is lost; drafts unpublish left stay as ordinary drafts. Safe to run twice. |

## Steps

1. Run `20261105160000_draft_published_apply.sql`. It ends with `COMMIT`; an error means nothing
   changed.
2. Run `20261105160000_draft_published_check.sql`: part one ends with `ROLLBACK` and no error; part two
   gives 8 rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'draft_published';`)
   in `migrations/README.md`. The types change: the studio change regenerates them against a local
   Postgres built by `verify/run.sh`.

# Applying keep_uploads_on_user_delete to the live project

**Applied live 2026-11-05** (ledger `20261105131416`) from its paste file; its check passed. Do not reapply.
It changes only what happens when a user or a contributor row is deleted. Clean-up step 1 of `.scratch/codebase-review/database.md` (H2), approved by the owner on
2026-11-05. Deleting a user from the dashboard, a script or an anonymous clean-up used to cascade their
contributions, points, hintos and uses away; only `delete_my_account` unlinked them first. Now a
before-delete trigger on `contributor` unlinks their rides first, as `delete_my_account(false)` does
(`contributor_id` null, `unlinked` true, the typed words cleared). `delete_my_account` and `finish_claim`
behave as before. One function and one trigger; no table, grant or row changes.

| File | What it does |
| --- | --- |
| `20261105180000_keep_uploads_on_user_delete_apply.sql` | One transaction. Checks `delete_account_keep_uploads` is in the ledger, and this is not. Applies `migrations/20261105180000_keep_uploads_on_user_delete.sql` (carried unchanged; `verify/keep-uploads-on-user-delete.sh` checks the copy). Checks the trigger is before delete and enabled, and its function callable by no app role. Writes the ledger row `keep_uploads_on_user_delete`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261105180000_keep_uploads_on_user_delete_check.sql` | Part one adds six test users with a ride each, deletes them every way a user can go, then rolls all of it back; it raises `FAILED: ...` on the first wrong result. Part two is read-only: 3 rows, all `ok` should be `t`. |
| `20261105180000_keep_uploads_on_user_delete_revert.sql` | One transaction: drops the trigger and its function and removes the ledger row. Touches no data. Safe to run twice. |

## Steps

1. Run `20261105180000_keep_uploads_on_user_delete_apply.sql`. It ends with `COMMIT`; an error means nothing
   changed.
2. Run `20261105180000_keep_uploads_on_user_delete_check.sql`: part one ends with `ROLLBACK` and no error;
   part two gives 3 rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'keep_uploads_on_user_delete';`)
   in `migrations/README.md`. The types do not change.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261105160000_draft_published_revert.sql`.

- Applied, and it must be withdrawn: run `20261105180000_keep_uploads_on_user_delete_revert.sql`.

# Applying lock_map_tables to the live project

**Applied live 2026-11-06** (ledger `20261106022456`) from its paste file; its check passed. Do not reapply.
The studio on `main` and on `staging` writes the map only through
the draft functions. Clean-up step 4 of `.scratch/codebase-review/database.md` (H1). Editors could still
insert, update and delete `route`, `route_variant`, `stop` and `route_stop` directly (0005, 0015), so an old
cached studio, a script or a browser console could change or hard-delete published rows with no draft, no
publish and no takedown record. Now `authenticated` keeps select only; the draft functions, which run with
their owner's rights, are unchanged. The write policies stay, inert without the grants. `service_role` (the
overview backfill) is unchanged. No table, function or row changes.

| File | What it does |
| --- | --- |
| `20261105190000_lock_map_tables_apply.sql` | One transaction. Checks `draft_published` is in the ledger, and this is not. Applies `migrations/20261105190000_lock_map_tables.sql` (carried unchanged; `verify/lock-map-tables.sh` checks the copy). Checks `authenticated` writes none of the four tables and still reads them. Writes the ledger row `lock_map_tables`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261105190000_lock_map_tables_check.sql` | Part one adds a test editor, two places and a route, proves every direct write refused and the draft functions working, then rolls all of it back. Part two is read-only: 4 rows, all `ok` should be `t`. |
| `20261105190000_lock_map_tables_revert.sql` | One transaction: grants the direct writes back and removes the ledger row. Touches no data. Safe to run twice. |

## Steps

1. Run `20261105190000_lock_map_tables_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261105190000_lock_map_tables_check.sql`: part one ends with `ROLLBACK` and no error; part two gives
   4 rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'lock_map_tables';`)
   in `migrations/README.md`. The types do not change.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261105190000_lock_map_tables_revert.sql`.

# Applying drop_dead_weight to the live project

**Applied live 2026-11-06** (ledger `20261106022531`) from its paste file; its check passed. Do not reapply.
No studio build and no publish reads what goes. Clean-up step 5 of
`.scratch/codebase-review/database.md`, the parts nothing reads or writes (M4, L4):

- `gps_session`, the editors' recorded trips from before the contributor app. Nothing writes it.
  `delete_my_account` deleted the caller's rows from it, so it is redefined without that one statement and is
  otherwise unchanged.
- `route.short_name` and `route.fare_as_of`: never written. The studio reads them as optional.
- `route_variant_route_id_idx`: `route_variant_one_per_direction` (route_id, reversed) covers it.

**Nothing is lost:** the apply refuses while `gps_session` has a row or either column holds a value. Then
nothing changes, and the owner decides what to keep first. The weekly backup names `gps_session` but skips a
name that matches nothing, so it keeps working.

Not in this step, because the studio or the publish reads them today: `route.route_code` and `long_name`,
`route_variant.direction_name`, `origin_terminal` and `destination_terminal`. Also not here: the merged read
rules and the grant and definer tidy-ups (L1, L2, L5).

| File | What it does |
| --- | --- |
| `20261105200000_drop_dead_weight_apply.sql` | One transaction. Checks `keep_uploads_on_user_delete` is in the ledger, this is not, and nothing would be lost. Applies `migrations/20261105200000_drop_dead_weight.sql` (carried unchanged; `verify/drop-dead-weight.sh` checks the copy). Checks all three are gone, the unique index stays and `delete_my_account` no longer names `gps_session`. Writes the ledger row `drop_dead_weight`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261105200000_drop_dead_weight_check.sql` | Part one adds a test account with a ride and a test route, proves `delete_my_account` and the publish still work, then rolls all of it back. Part two is read-only: 5 rows, all `ok` should be `t`. |
| `20261105200000_drop_dead_weight_revert.sql` | One transaction: re-creates `gps_session` (empty, with its policies, indexes and grant), the two columns (empty, at the end of `route`) and the index; restores `delete_my_account`; removes the ledger row. Safe to run twice. |

## Steps

1. Run `20261105200000_drop_dead_weight_apply.sql`. It ends with `COMMIT`; an error means nothing changed. If it
   says something holds rows or values, stop and decide what to keep.
2. Run `20261105200000_drop_dead_weight_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 5
   rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'drop_dead_weight';`)
   in `migrations/README.md`. The types change; this PR carries them, regenerated against a local Postgres
   with the migration applied.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261105200000_drop_dead_weight_revert.sql`.

# Applying retire_review_steps to the live project

**Applied live 2026-11-11** (ledger `20261111173006`) from its paste file; its check passed (4 rows, all `t`). Do
not reapply. Main and staging both ran the studio that saves with `save_draft`, publishes with `publish_draft`
and unpublishes with `unpublish`, so nothing called what it dropped.

The second half of clean-up step 3: `approve_draft`, `approve_reviewed_draft`, `submit_draft` and
`send_back_draft` are dropped, so approval has one way in, `publish_draft`, always with the revision check
(H3); editors lose the direct update of a draft and `draft_update` goes, so a draft's status can no longer
be set by hand (M2). After this, `20261105160000_draft_published_check.sql` no longer passes as written: it
proves the old path still works.

| File | What it does |
| --- | --- |
| `20261110190000_retire_review_steps_apply.sql` | One transaction. Checks `draft_published` is in the ledger, and this is not. Applies `migrations/20261110190000_retire_review_steps.sql` (carried unchanged; `verify/retire-review-steps.sh` checks the copy). Checks the four functions are gone, no direct update of a draft is left, and the new path is whole. Writes the ledger row `retire_review_steps`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261110190000_retire_review_steps_check.sql` | Part one adds a test editor and a hotspot's draft, proves the direct update refused and the new path working, then rolls all of it back. Part two is read-only: 4 rows, all `ok` should be `t`. |
| `20261110190000_retire_review_steps_revert.sql` | One transaction: re-creates the four functions with their grants, gives back the direct update under `draft_update`, and removes the ledger row. Touches no data. Safe to run twice. |

## Steps

1. Confirm `main` has the new studio deployed.
2. Run `20261110190000_retire_review_steps_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
3. Run `20261110190000_retire_review_steps_check.sql`: part one ends with `ROLLBACK` and no error; part two
   gives 4 rows, all `ok = t`.
4. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'retire_review_steps';`)
   in `migrations/README.md`. The types change (four functions go): regenerate them.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied too early, or it must be withdrawn: run `20261110190000_retire_review_steps_revert.sql`.

# Applying drop_inert_write_policies to the live project

**Applied live 2026-11-21** (ledger `20261121051731`) from its paste file; its read-only check passed (5 rows, all `t`). Do not reapply.

`route`, `route_variant`, `stop` and `route_stop` each carry an insert, an update and a delete policy for
editors, from 0005 and 0015. Since `lock_map_tables` no app role holds the grants those policies would apply
to, and the map changes only through the draft functions, which are not subject to them. So the twelve
policies decide nothing, and they go, leaving these tables with read policies only. Both read policies per
table stay as two (one merged policy would make `anon` evaluate `private.is_editor()`, which it may not
run), and so do `takedown`'s, which the nightly publish reads through.

| File | What it does |
| --- | --- |
| `20261112100000_drop_inert_write_policies_apply.sql` | One transaction. Checks `lock_map_tables` is in the ledger, this is not, and no app role holds a write grant on the four tables. Applies `migrations/20261112100000_drop_inert_write_policies.sql` (carried unchanged; `verify/drop-inert-write-policies.sh` checks the copy). Checks the twelve are gone, the ten read policies are there and row level security is on, and writes the ledger row. A second run stops and changes nothing. |
| `20261112100000_drop_inert_write_policies_check_readonly.sql` | **The one to run on the live project.** Read-only: it reads the catalog and the ledger and writes nothing. 5 rows, all `ok` should be `t`. |
| `20261112100000_drop_inert_write_policies_check_full.sql` | **Never on the live project**: for `verify/drop-inert-write-policies.sh`'s throwaway database only. It adds a test editor, a test account, two places and a route, proves every direct write refused for anon, the account and the editor, the reads unchanged and the draft functions working, rolls all of it back, then gives the same 5 rows. |
| `20261112100000_drop_inert_write_policies_revert.sql` | One transaction: re-creates the twelve policies as 0005 and 0015 wrote them and removes the ledger row. Touches no data. Safe to run twice. |

## Steps

1. Run `20261112100000_drop_inert_write_policies_apply.sql`. It ends with `COMMIT`; an error means nothing
   changed.
2. Run `20261112100000_drop_inert_write_policies_check_readonly.sql`: 5 rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'drop_inert_write_policies';`)
   in `migrations/README.md`, add `20261112100000_drop_inert_write_policies` to `APPLIED` in
   `verify/schema-snapshot.sh` and rewrite the snapshot (`--write`). No types change.

# Applying waitlist to the live project

**Applied live** on 2026-11-12 (ledger `20261112124300`, read from the live ledger). Nothing to do here: do not
reapply. `public.waitlist` holds the emails people left on `/app/` and Coming soon to be told when the app is
out. Nothing in the app reads it. The form on `/app/` and the `waitlist` Edge Function's code are removed from the
repo; Coming soon goes with the site Worker's switch (#1439). The deployed function, its secrets and the table's
end are the owner's steps in "Ending the waitlist" (#1440). Its three files stay as the record of how
it was made:

| File | What it does |
| --- | --- |
| `20261112120000_waitlist_apply.sql` | One transaction: makes `public.waitlist` (`service_role` selects and inserts, `anon` and `authenticated` nothing, row security on) and writes the ledger row `waitlist`. |
| `20261112120000_waitlist_check.sql` | Part one proves who can and cannot read or add, rolled back. Part two is read-only. |
| `20261112120000_waitlist_revert.sql` | Drops the table and removes the ledger row; refuses while the list holds an email. |

To read the list in the SQL editor: `select email from public.waitlist order by created_at;`.

# Applying edsa_carousel to the live project

**Applied live** by the owner on 2026-11-26 (ledger `20261126014035`); its check passed, 4 rows all `t`. Do not reapply. The EDSA
Carousel is drawn in the studio as a line: a route whose mode is `busway` ("EDSA Carousel" in the
studio's mode picker) and hintuans marked as its stations (line `EDSA-C`). Before it was applied,
Publish refused either one. Rows already saved were valid before and after.

| File | What it does |
| --- | --- |
| `20261125090000_edsa_carousel_apply.sql` | One transaction. Checks this is not in the ledger. Applies `migrations/20261125090000_edsa_carousel.sql` (carried unchanged; `verify/edsa-carousel.sh` checks the copy). Checks `transport_mode` has `busway` and the station check names all five lines. Writes the ledger row `edsa_carousel`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261125090000_edsa_carousel_check.sql` | Part one makes a hintuan an EDSA-C station, a PRFS one and none, proves EDSA-X is refused, then rolls all of it back. Part two is read-only: 4 rows, all `ok` should be `t`. |
| `20261125090000_edsa_carousel_revert.sql` | One transaction: the station check goes back to the four lines and the ledger row goes. Refuses, changing nothing, while a stop is an EDSA-C station or a route is `busway`. The value `busway` stays in the enum (Postgres cannot drop one). Safe to run twice. |

## Steps

1. Run `20261125090000_edsa_carousel_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261125090000_edsa_carousel_check.sql`: part one ends with `ROLLBACK` and no error; part two gives
   4 rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'edsa_carousel';`) in
   `migrations/README.md`, add `20261125090000_edsa_carousel` to `APPLIED` in `verify/schema-snapshot.sh`,
   rewrite the snapshot (`--write`) and regenerate `src/shared/types/database.types.ts`.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: change every `busway` route to another mode and unmark every EDSA-C
  station, then run `20261125090000_edsa_carousel_revert.sql`.

# The station relink (ADR 0010)

Not a migration: no schema changes. Road routes now list the train and Carousel stations they pass
(never a ferry's), but a direction's links are written only when it or a hotspot is saved, so the
directions saved before the rule changed lack them. These three files add exactly those links, with
the `stop_sequence` a save would store. They were generated from the live tables on 2026-11-27 by
`scripts/relink/relink-stations.mjs`, which reads them as the publish does (publishable key,
published rows only) and works the links out with the studio's own save rule on each full stored
line.

**Run it only once the rule is live**: #1266 and the ferry follow-up merged into `main`, and the
studio and the Publish map workflow running from it. Before that, the live studio still follows the
old rule: a save of one of these routes or stations would delete the links again, and the publish's
map-data check would warn about each one.

| File | What it does |
| --- | --- |
| `20261127120000_relink_stations_check.sql` | Read-only dry run: the planned links, how many are already there, routes and stations saved, taken down or gone since the plan was made, open drafts on them, and the `route_stop` row count. |
| `20261127120000_relink_stations_apply.sql` | One transaction: adds 94 links on 14 directions, removes none. Refuses, changing nothing, while a draft is open on a route or station it touches (a link write bumps both revisions and would make that draft stale), or when one of them changed since the plan (then regenerate). A second run finds every link there and changes nothing. |
| `20261127120000_relink_stations_revert.sql` | One transaction: removes those 94 (direction, station) links, also where a later studio save wrote the same link, so use it only to undo the apply straight away. Refuses while a draft is open on them. |

## Steps

1. Check the precondition above.
2. Publish or discard any open route draft on Commonwealth Avenue, Quirino Highway, Regalado Avenue,
   Mindanao Avenue or Batasan Road first: a draft on a route this links makes the apply refuse, and one
   published after it would drop these links.
3. Run the check. Expect: planned 94, already linked 0, routes changed 0, stations changed 0, open
   drafts 0. Open drafts: approve or send them back first. Anything changed: regenerate (below).
4. Run the apply. It ends with a notice, `relink: 94 link(s) added`.
5. Run the check again: already linked 94, `route_stop rows now` up by 94. (The routes and stations
   now read as changed: the links bumped their revisions, as a save does.)
5. Run the Publish map workflow, or wait for the nightly run. The map-data check's "passes … but is
   not linked" warnings for stations should be gone, and the Taft routes list their stations.

To regenerate against the tables as they are now (after map edits, say):
`node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/relink/relink-stations.mjs`
prints the plan and writes nothing; add `--write` to rewrite the three files, then commit them.

# Applying discard_stale_draft to the live project

**Applied by the owner on 2026-11-28** (ledger `20261128150102`); its check passed. Kept for the record; do not reapply.

`20261128090000_discard_stale_draft` replaces one function, `public.discard_draft` (same signature, same
grants, still a security definer with its search path pinned). Another editor may discard a draft once it
has gone 7 days without a change (`draft.updated_at`); a younger one answers `draft_too_recent` with the
time it can be discarded from, and nothing is deleted. The maker's own draft, and a maker-less one, are
discarded at any age, as before. No table, policy or row changes. Apply it before the studio with the Discard… button is deployed: until it is, the older function still answers `not_your_draft` to another editor, and the studio says so in words. The 7 days are also `OTHER_EDITOR_DISCARD_DAYS` in
`src/features/studio/data/draft-discard.ts`; the two numbers must match.

| File | What it does |
| --- | --- |
| `20261128090000_discard_stale_draft_apply.sql` | One transaction. Checks this is not in the ledger and `review_rules` is. Applies `migrations/20261128090000_discard_stale_draft.sql` (carried unchanged). Checks `discard_draft` is a definer with a pinned path, answers `draft_too_recent` before it deletes, and is granted to `authenticated` only. Writes the ledger row `discard_stale_draft`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261128090000_discard_stale_draft_check.sql` | Part one adds two test editors and five hotspot drafts of set ages, proves the rule (1 day and 6 days 23 hours refused; exactly 7 and 30 days discarded; the maker's own and a maker-less draft at any age; a save starts the 7 days again), then rolls all of it back. Part two is read-only: 5 rows, all `ok` should be `t`. |
| `20261128090000_discard_stale_draft_revert.sql` | One transaction: `discard_draft` as `review_rules` wrote it (only the maker, or anyone once the maker is gone), and the ledger row removed. Touches no data. Safe to run twice. |

## Steps

1. Run `20261128090000_discard_stale_draft_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261128090000_discard_stale_draft_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 5 rows,
   all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'discard_stale_draft';`) in
   `migrations/README.md`, add `20261128090000_discard_stale_draft` to `APPLIED` in `verify/schema-snapshot.sh`
   and rewrite the snapshot (`--write`). The signature is unchanged, so the generated types need no change.

# Applying refresh_draft_base_maker to the live project

**Applied by the owner on 2026-11-29** (ledger `20261129041211`); its check passed. Kept for the record; do not reapply.

`20261128120000_refresh_draft_base_maker` replaces one function, `public.refresh_draft_base` (Keep my draft;
same signature, same grants, still a security definer with its search path pinned). It answers
`not_your_draft` to an editor who is not the draft's maker, before it reads the revision or changes anything,
the rule `save_draft` already has. A draft whose maker's account is gone can still be kept by any editor. The
studio already refuses Keep on another editor's draft in the browser; this makes the database say it too, and
stops another editor resetting a draft's 7 days (`20261128090000_discard_stale_draft`) through Keep. One path is left
and is not changed here: `unpublish` rebases the unpublished subject's own in-sync draft, which counts as a change,
so unpublishing resets that one draft's 7 days once. No table, policy or row changes.

| File | What it does |
| --- | --- |
| `20261128120000_refresh_draft_base_maker_apply.sql` | One transaction. Checks this is not in the ledger and `review_rules` is. Applies `migrations/20261128120000_refresh_draft_base_maker.sql` (carried unchanged). Checks `refresh_draft_base` is a definer with a pinned path, answers `not_your_draft` before it reads the revision or updates, and is granted to `authenticated` only. Writes the ledger row `refresh_draft_base_maker`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261128120000_refresh_draft_base_maker_check.sql` | Part one adds two test editors and two hotspot drafts, proves another editor's Keep is refused (with the right revision and a wrong one, never telling it the revision) and changes nothing, the maker's own Keep answers `ok`, and a maker-less draft is kept by any editor, then rolls all of it back. Part two is read-only: 3 rows, all `ok` should be `t`. |
| `20261128120000_refresh_draft_base_maker_revert.sql` | One transaction: `refresh_draft_base` as `review_rules` wrote it (no maker test), and the ledger row removed. Touches no data. Safe to run twice. |

## Steps

1. Run `20261128120000_refresh_draft_base_maker_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261128120000_refresh_draft_base_maker_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 3 rows,
   all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'refresh_draft_base_maker';`) in
   `migrations/README.md`, add `20261128120000_refresh_draft_base_maker` to `APPLIED` in `verify/schema-snapshot.sh`
   and rewrite the snapshot (`--write`). The signature is unchanged, so the generated types need no change.


# The beside relink (ADR 0013)

Not a migration: no schema changes. A road route now also stops at a hintuan beside its line (within 20 m,
on the right of travel; ADR 0013), but a direction's links are written only when it or a hotspot is saved,
so the directions saved before the rule lack those stops. These three files add exactly those links, with
the `stop_sequence` a save would store. They were generated from the live tables on 2026-12-01 by
`scripts/relink/relink-beside.mjs`, which reads them as the publish does (publishable key, published rows
only) and works the links out with the studio's own save rule on each full stored line.

**The owner pastes these, then a republish follows.** Run them only once the rule is live: the beside-stops
change merged into `main`, and the studio and the Publish map workflow running from it. Before that, the
live studio still follows the old rule: a save of one of these routes would delete the links again.

| File | What it does |
| --- | --- |
| `20261201090000_relink_beside_check.sql` | Read-only dry run: the planned links, how many are already there, routes and hintuans saved, taken down or gone since the plan was made, open drafts on them, and the `route_stop` row count. |
| `20261201090000_relink_beside_apply.sql` | One transaction: adds 20 links on 11 directions, removes none. Refuses, changing nothing, while a draft is open on a route or hintuan it touches (a link write bumps both revisions and would make that draft stale), or when one of them changed since the plan (then regenerate). A second run finds every link there and changes nothing. |
| `20261201090000_relink_beside_revert.sql` | One transaction: removes those 20 (direction, hintuan) links, also where a later studio save wrote the same link, so use it only to undo the apply straight away. Refuses while a draft is open on them. |

The 20 links, by route and direction:

| Direction | Hintuan beside it |
| --- | --- |
| Cubao – SM Fairview · Cubao → SM Fairview | Pearl Drive, Fairview Center Mall, North Fairview Petron |
| Novaliches – Philcoa · Philcoa → Novaliches | Pearl Drive, Fairview Center Mall, North Fairview Petron |
| Bagong Silang Kanan 5 – Philcoa · Philcoa → Bagong Silang Kanan 5 | Pearl Drive, Fairview Center Mall, North Fairview Petron |
| PITX – S. Palay · PITX → S. Palay | Pearl Drive, Fairview Center Mall, North Fairview Petron |
| Dahlia – Pier · Pier → Dahlia | Pearl Drive |
| PITX – S. Palay · S. Palay → PITX | SM Mall of Asia (MOA) |
| UPLB – UP Diliman · UP Diliman → UPLB | UP Archaeology Waiting Spot, Arrow Waiting Shed |
| UPLB – UP Diliman · UPLB → UP Diliman | Arrow Waiting Shed (the one on its side) |
| UP - Ikot | UP CSSP, Sampaguita & Kamia Residence Hall Waiting Shed |
| Cogeo – Cubao · Cubao → Cogeo | LRT-2 Santolan Station |
| Robinsons Antipolo – Cubao via Marcos Highway · Cubao → Robinsons Antipolo | LRT-2 Santolan Station |

## Steps

1. Check the precondition above.
2. Publish or discard any open route draft on Commonwealth Avenue, Quirino Highway, Regalado Avenue,
   Mindanao Avenue or Batasan Road first: a draft on a route this links makes the apply refuse, and one
   published after it would drop these links.
3. Run the check. Expect: planned 20, already linked 0, routes changed 0, hintuans changed 0, open drafts
   0. Open drafts: publish or discard them first. Anything changed: regenerate (below).
4. Run the apply. It ends with a notice, `relink: 20 link(s) added`.
5. Run the check again: already linked 20, `route_stop rows now` up by 20. (The routes and hintuans now
   read as changed: the links bumped their revisions, as a save does.)
6. **Republish**: run the Publish map workflow, or wait for the nightly run. The map-data check's "stops
   beside … but is not linked" warnings should be gone, and the routes list their beside stops.

To regenerate against the tables as they are now (after map edits, say):
`node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/relink/relink-beside.mjs`
prints the plan and writes nothing; add `--write` to rewrite the three files, then commit them.

# The MRT-7 stations

Not a migration: no schema changes. The owner's decision of 2026-11-29
(`.scratch/mrt-7-stations/checklist.md`): MRT-7's stations go on the map as hintuans, stations only,
with no MRT-7 route while the line is not running, and with no `line` (the check allows only the running
lines), so the road routes that pass them list them as stops (ADR 0010, ADR 0013). These three files add
12 of its 14 stations and the links the routes that already pass them are owed. They were generated on
2026-12-01 by `scripts/import/mrt7-stations.mjs`, which makes each box the way the rail import made
LRT-1's, LRT-2's and MRT-3's: a rectangle over the station's outline on OpenStreetMap, laid along its
track, at least 20 m wide, here cut to reach at most 59 m (the studio centres a tap in a box up to 60 m,
`MAX_CENTRED_M`). Each is named "_name_ Station" without the line, as a running line's station reads
on the map. It reads the live tables as the publish does (publishable key, published rows only)
and works the links out with the studio's own save rule, as the beside relink does. Station outlines
© OpenStreetMap contributors, ODbL 1.0.

All 81 links are passes (the 5 m rule), none beside, so they are the same under the rule live today and
under ADR 0013: the apply need not wait for the beside rule to reach `main`.

| File | What it does |
| --- | --- |
| `20261201120000_mrt7_stations_check.sql` | Read-only dry run: the boxes and links planned, how many are already there, other hotspots with a box's name or within 60 m of a box's middle, the directions it links redrawn, taken down or gone since the plan, open drafts on the routes it links and hotspot drafts on a box's spot or name, and the `stop` and `route_stop` row counts. |
| `20261201120000_mrt7_stations_apply.sql` | One transaction: adds the 12 hintuans, approved and ready to publish (their maker the MRT-3 stations' maker, as the rail import's), and 81 links on 19 directions. Refuses, changing nothing, when a box is already there (so a second run stops at once), when another hotspot has a box's name or stands within 60 m of one, while a draft is open on a route it links or a hotspot draft is on a box's spot or name, or when a direction it links was redrawn since the plan (then regenerate). It holds the routes it links (`for update`) from its first check to its commit. |
| `20261201120000_mrt7_stations_revert.sql` | One transaction: removes the 12 hintuans and every link to them, also any a studio save wrote since, and the record of any taken down. Refuses while a route starts or ends at one, or a draft is open on one or on a route linked to one. |

The 12 boxes, north to south:

| Station (OpenStreetMap) | Box | Informal name | Place it joins | Links |
| --- | --- | --- | --- | --- |
| Sacred Heart Station (relation/21066683) | 43 × 43 m | Sacred Heart | its own | 4 |
| Quirino Highway Station (way/1376146823) | 58 × 58 m | Quirino Highway (alias Quirino) | its own | 7 |
| Mindanao Avenue Station (way/1469984721) | 59 × 59 m | Mindanao Avenue | its own | 7 |
| Regalado Avenue Station (way/910654579) | 59 × 59 m | Regalado (alias Regalado Avenue) | its own | 7 |
| Doña Carmen Station (way/910654580) | 59 × 34 m | Doña Carmen | its own | 9 |
| Manggahan Station (way/799600846) | 58 × 58 m | Manggahan | its own | 9 |
| Batasan Station (way/901908936) | 45 × 45 m | Batasan | its own | 9 |
| Don Antonio Station (way/26202828) | 44 × 44 m | Don Antonio | its own | 9 |
| Tandang Sora Station (way/670398505) | 42 × 42 m | Tandang Sora | its own | 9 |
| University Avenue Station (way/529409684) | 20 × 58 m, reaching the roads (below) | University Avenue | its own | 11 |
| Quezon Memorial Circle Station (way/547151163) | 52 × 52 m | Quezon City Hall (alias Quezon Memorial Circle): the NHA Interchange terminal's informal name, read when the script runs | Quezon City Hall (the NHA Interchange terminal's) | 0 |
| North Avenue Station (way/910344270) | 51 × 44 m | North Avenue | North Avenue (MRT-3's station, some 330 m south) | 0 |

Boxes are along × across the track. University Avenue's outline on OpenStreetMap is only its 23 m
platform in the middle of Commonwealth, with the road lines some 28 to 31 m off, so its box is made
otherwise: 20 m along the track, the rail import's narrowest, and across it
exactly to the nearest road line on each side, uncapped. The script refuses it when a side has no
road between 10 and 50 m off (a nearer one is a cross street, which would make a sliver). It is 58 m across the road and reaches
59.5 m as the studio measures it, so today it happens to stay under `MAX_CENTRED_M` and a Snap tap
inside it does centre on it. The script does not hold it there: regenerated after a road line moves
outward, it grows past 60 m, and then a Snap tap inside it stays where it lands.

Quirino's ground name is "Quirino Highway Station", not its sign's "Quirino Station", so it does not
read on the map as LRT-1's Quirino Station in Malate. "North Avenue Station" does read as MRT-3's, in
the same place some 330 m south, as the owner wants; the stored names differ, so nothing refuses it.

Tala and San Jose del Monte are not here: OpenStreetMap has neither yet. Draw them in the
studio, or add them to `STATIONS` in the script once OpenStreetMap does and regenerate.

## Steps

1. Run the beside relink first if it is still to run (above): this apply bumps the revisions of routes
   the beside relink also links, which would make it refuse until regenerated. This one checks each
   direction's line, not its route's revision, so the beside relink does not stop it.
2. Publish or discard any open route draft on Commonwealth Avenue, Quirino Highway, Regalado Avenue,
   Mindanao Avenue or Batasan Road first: a draft on a route this links makes the apply refuse, and one
   published after it would drop these links.
3. Run the check. Expect: boxes planned 12, boxes already there 0, other hotspots with a box's name 0,
   within 60 m 0, planned links 81, already linked 0, directions redrawn 0, open drafts 0 and 0. Open
   drafts: publish or discard them first. A direction redrawn: regenerate (below).
4. Run the apply. It ends with a notice, `mrt7: 12 hintuan(s) and 81 link(s) added`.
5. Run the check again: boxes already there 12, already linked 81, `stop rows now` up by 12 and
   `route_stop rows now` up by 81.
6. **Republish**: run the Publish map workflow, or wait for the nightly run. The 12 boxes reach the
   commuter map only then.

To regenerate against the tables and OpenStreetMap as they are now:
`node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/import/mrt7-stations.mjs`
prints the boxes, their links and anything near them, and writes nothing; add `--write` to rewrite the
three files, then commit them. `--write` refuses, writing nothing, while a box has another hotspot near
it or of its name, the publish's map-data check finds a new problem, or the boxes would change links
not theirs to add.


# Applying osm_route_link to the live project

**Applied by the owner on 2026-12-03** (ledger `20261203054744`); its check passed. Kept for the record; do not reapply.

`20261201090000_osm_route_link` adds one table, `public.osm_route_link`: which OpenStreetMap route relation a
Para route was drawn from, for the studio's OSM routes page (`.scratch/osm-routes-page/issues/06-in-para-links.md`).
One row a relation and route: `osm_relation_id`, `route_id` (the route's id as its draft names it, so no foreign
key: a new route has no row until it is published), `osm_version` (the relation's version it was drawn from),
`linked_by` and `linked_at`. Editors read every link, add their own and remove any; nobody updates one; `anon` gets
nothing. No other table or row changes, and nothing reads it until the studio's save writes it (ticket 06, steps 2
and 3).

| File | What it does |
| --- | --- |
| `20261201090000_osm_route_link_apply.sql` | One transaction. Checks this is not in the ledger, the table is not there and `private.is_editor()` is. Applies `migrations/20261201090000_osm_route_link.sql` (carried unchanged). Checks row security is on with one rule each for select, insert and delete, all for `authenticated`, `anon` and `service_role` hold no privilege on it (truncate, references and trigger included), and `authenticated` exactly select, insert and delete (each privilege asked alone). Writes the ledger row `osm_route_link`. Any failed check raises and nothing is changed. A second run stops at the first check, says it is already applied (whether or not the ledger row was written) and changes nothing. |
| `20261201090000_osm_route_link_check.sql` | Part one adds two test editors and an account that is no editor, and rolls all of it back. An editor adds a link stamped as theirs and is refused one stamped as another's or no one's, and an update; the account that is no editor reads, adds and removes nothing; `anon` reads and adds nothing; the other editor removes the first's link. Part two is read-only: 6 rows, all `ok` should be `t`. |
| `20261201090000_osm_route_link_revert.sql` | One transaction: drops the table and removes the ledger row. Refuses, changing nothing, while the table holds a link. Safe to run twice. |

## Steps

1. Run `20261201090000_osm_route_link_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261201090000_osm_route_link_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 6 rows,
   all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'osm_route_link';`) in
   `migrations/README.md`, add `20261201090000_osm_route_link` to `APPLIED` in `verify/schema-snapshot.sh`, rewrite
   the snapshot (`--write`) and regenerate `src/shared/types/database.types.ts`.

# Ending the waitlist on the live project

**The first is applied live** (ledger `20261224030921`, seen on 2026-12-24); **the second is not.** Para is live, so the waitlist's form (on `/app/` and Coming soon) and the `waitlist` Edge
Function are removed from the code, in the same release as the first migration below (#1439 and #1441). Two
migrations end the list itself, in two steps, weeks apart:

1. `20261210120000_stop_waitlist_writes`, once that release is out: no role but the owner's may read or add to
   `public.waitlist` (the functions' `service_role` loses its select and insert), and any rule on it is dropped.
   Every email stays.
2. `20261210120100_drop_waitlist`, **only after the owner has sent the list its one email**. The form promised
   "We'll email you once, when the iPhone app is out", so that email goes when the owner decides, and only then:
   the table and every email in it go. It is not in the ledger until then, and must not be applied before. Copies
   outside the table are not touched: Resend's logs of the confirmations it sent, and Supabase's backups until they
   expire. Never run it, or any of these files, with `supabase db push`.

| File | What it does |
| --- | --- |
| `20261210120000_stop_waitlist_writes_apply.sql` | One transaction. Checks this is not in the ledger, the list is there and `waitlist` is in the ledger, and nothing else can still reach the list: no function names it or leans on it (a `BEGIN ATOMIC` one included), no view or rule uses it, no trigger sits on it, no pg_cron job names it. It stops and names any it finds, for the owner to look at first. Locks the list, applies `migrations/20261210120000_stop_waitlist_writes.sql` (carried unchanged; `verify/waitlist-end.sh` checks the copy), and checks `anon`, `authenticated` and `service_role` hold no privilege on it, no rule is left, row security is on, and the number of emails is the same. Writes the ledger row `stop_waitlist_writes`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261210120000_stop_waitlist_writes_check.sql` | Part one tries to read, add, change, delete and empty the list as `anon`, `authenticated` and `service_role`, proves each refused and every email still there, and rolls back. It reads no email. Part two is read-only: 6 rows, all `ok` should be `t`. |
| `20261210120000_stop_waitlist_writes_revert.sql` | One transaction: gives `service_role` its select and insert back, as `waitlist` left it, and removes the ledger row. Touches no email. Refuses once `drop_waitlist` is applied. Safe to run twice. |
| `20261210120100_drop_waitlist_apply.sql` | One transaction. Refuses unless its `set_config` line is changed from `'no'` to `'yes'`, `stop_waitlist_writes` is in the ledger, this is not, the list is there and no view or other table's key leans on it. Applies `migrations/20261210120100_drop_waitlist.sql` (carried unchanged; the migration carries the same guard, so the bare file refuses too), checks the list is gone, writes the ledger row `drop_waitlist`. A second run stops at the first check and changes nothing. |
| `20261210120100_drop_waitlist_check.sql` | Read-only: 2 rows, all `ok` should be `t`. |
| `20261210120100_drop_waitlist_revert.sql` | One transaction: makes the table again, **empty** and closed as `stop_waitlist_writes` left it, and removes the ledger row. No email comes back. Does nothing while `drop_waitlist` is not in the ledger. Safe to run twice. |

## Steps, with the release

1. Wait until the release that removes the form is deployed (`/app/` shows no email field).
2. Delete both Edge Functions that write to the list: `waitlist`, and `quick-worker`, an earlier copy of it
   deployed under the dashboard's default name. Supabase → Edge Functions → each → Settings → Delete function (or
   `supabase functions delete waitlist --project-ref smzwbqxttdyvohuizynl`, and the same for `quick-worker`).
3. Delete its secrets: Supabase → Edge Functions → Secrets → delete `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY` and
   `WAITLIST_FROM`. Leave the `SUPABASE_*` ones, which Supabase sets. `TURNSTILE_SECRET_KEY` was a copy of the
   same Turnstile widget's secret that Supabase Auth holds for the studio's and contributor page's sign-in: only
   the copy goes; do not rotate the widget's secret for this. The project's secret key the function read
   (`SUPABASE_SECRET_KEYS`) stays valid; rotating it is the owner's choice, not needed here.
4. In Resend, delete the sending-only API key made for the waitlist (API Keys). The key Supabase Auth's SMTP uses
   stays.
5. Run `20261210120000_stop_waitlist_writes_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
6. Run `20261210120000_stop_waitlist_writes_check.sql`: part one ends with `ROLLBACK` and no error; part two gives
   6 rows, all `ok = t`.
7. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'stop_waitlist_writes';`) in
   `migrations/README.md`.

The list is kept for its one promised email (the iPhone app), which the owner sends when they decide; Para going
live is not that email. To read the list then: `select email from public.waitlist order by created_at;` in the SQL
editor. Sending it with every address in Bcc keeps the people on the list from seeing each other's.

## Steps, after the one email is sent

1. Export the list first only if a copy must be kept, and never into the repo.
2. Paste `20261210120100_drop_waitlist_apply.sql` into the SQL editor, change `'no'` to `'yes'` on its
   `set_config` line there (never in the repo's copy), and run it. It ends with `COMMIT`; an error means nothing
   changed.
3. Run `20261210120100_drop_waitlist_check.sql`: 2 rows, all `ok = t`.
4. Record the ledger version in `migrations/README.md`, and regenerate `src/shared/types/database.types.ts`: the
   `waitlist` type goes.

The schema snapshot has the list as `stop_waitlist_writes` left it. Once `drop_waitlist` is applied, add it to `APPLIED`
in `verify/ledger.sh` and rewrite the snapshot (`--write`, on Postgres 17).

## Recovery

- An apply refused: nothing changed. The message names what it found. A function, view, trigger or job it names
  is the owner's to look at: drop it, or change it so it no longer reaches the list (an export function the owner
  wrote included), then apply again.
- Writes must be opened again (the form is not coming back, so only for a reason of the owner's): run
  `20261210120000_stop_waitlist_writes_revert.sql`.
- The drop cannot be undone: its revert makes an empty table.

# Applying many_terminals_per_place to the live project

**Applied on 2026-12-15** (ledger `20261214172816`); its check passed, 6 rows all `t`. Kept for the record; do not reapply.

The owner's decision of 2026-12-15: a place (every hotspot sharing one informal name, such
as "Cubao") may have many terminals, each with its own ground name ("EJeep Cubao Terminal", "Cubao Mercury").
`20261215090000_many_terminals_per_place` drops `stop_terminal_place_unique`, the index that held a place to one
approved terminal (0014, partial since 0018), and replaces `private.refusal()` with 0022's definition less the one
line that mapped that index to `terminal_place_taken` (same signature, grants and settings). No table, rule or row
changes. The studio still refuses a second terminal at a place in the browser until its own change lifts that, so
on its own this changes nothing an editor sees.

| File | What it does |
| --- | --- |
| `20261215090000_many_terminals_per_place_apply.sql` | One transaction. Checks this is not in the ledger, `stop_terminal_place_unique` is there as 0018 made it, and `refusal()` maps it to `terminal_place_taken`. Applies `migrations/20261215090000_many_terminals_per_place.sql` (carried unchanged; `verify/many-terminals.sh` checks the copy). Checks `stop` has no unique index but its primary key, and `refusal()` is the old text less that one line, immutable, not a definer, its path pinned, run by no API role, and still maps every other constraint to its code. Writes the ledger row `many_terminals_per_place`. Any failed check raises and nothing is changed. A second run stops at the first check and changes nothing. |
| `20261215090000_many_terminals_per_place_check.sql` | Part one adds a test editor and three approved terminals at one place (one saved directly, one named for the place alone, one published from a draft by the editor), takes the first down and puts it back beside the others, then rolls all of it back. Part two is read-only: 6 rows, all `ok` should be `t`. |
| `20261215090000_many_terminals_per_place_revert.sql` | One transaction: the index comes back exactly as 0018 made it, `refusal()` as 0022 wrote it, and the ledger row goes. Refuses, changing nothing, while two approved terminals share a place, and names each such place with its terminals. Safe to run twice. |

## Steps

1. Run `20261215090000_many_terminals_per_place_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261215090000_many_terminals_per_place_check.sql`: part one ends with `ROLLBACK` and no error; part two
   gives 6 rows, all `ok = t`.
3. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'many_terminals_per_place';`) in
   `migrations/README.md`, add `20261215090000_many_terminals_per_place` to `APPLIED` in `verify/ledger.sh` and
   rewrite the snapshot (`--write`, on Postgres 17). No signature changes, so the generated types need no change.

After it, `0018_check.sql`'s row 6 (three uniqueness indexes) reads false: expected, as its comment says.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: while two approved terminals share a place the revert refuses and names
  them. Take one of each down, or give it another informal name, then run
  `20261215090000_many_terminals_per_place_revert.sql`.

# Applying contributor_consent to the live project

**Applied on 2026-12-23** (ledger `20261223102401`); its check passed, 11 rows all `t`. Kept for the record; do not reapply.

Ticket C1 of the plan to put Record and Account inside the commuter app. It records what each
account agreed to, lets it withdraw and delete the rides it sent, and marks each ride, since a deleted account's rides
no longer say whose they were. A ride may be sold or train only if it began with that choice on, and nothing new is
drawn from a withdrawn one (ADR 0004). It also makes the phone number optional, and closes a gap: deleting an account
left the notes typed on stops. The pages and apps already out keep working: an account that never agreed still sends
rides, and the studio still uses every ride that isn't withdrawn.

| File | What it does |
| --- | --- |
| `20261223090000_contributor_consent_count.sql` | Read-only, run first. One row: rides stored, rides from deleted accounts, how many of those hold notes, and how many notes the clean-up will erase. Shows no one's words. |
| `20261223090000_contributor_consent_apply.sql` | One transaction. Checks this has not run and that the six functions it replaces are the ones in `schema/snapshot.sql`. Applies `migrations/20261223090000_contributor_consent.sql` (carried unchanged; `verify/contributor-consent.sh` checks the copy). Then, as its own step 3, the **one-time clean-up**: on rides of accounts already deleted, and no others, it erases the notes on stops and marks the ride as a deleted account's. Checks the result and writes the ledger row `contributor_consent`. Any failed check raises and nothing is changed. A second run stops at the first check. |
| `20261223090000_contributor_consent_check.sql` | Part one adds test users with rides, goes through agreeing, choosing, withdrawing, claiming, deleting rides and deleting accounts, and rolls all of it back. Part two is read-only: 11 rows, all `ok` should be `t`. |
| `20261223090000_contributor_consent_revert.sql` | One transaction: the table, the columns and the calls go, the six functions come back as they were, and the ledger row goes. Refuses, changing nothing, once anyone has agreed or withdrawn, or a ride carries a yes or a withdrawal. Safe to run twice. It does not bring back the notes the clean-up erased, or rides people deleted. |

## Steps

1. Run `20261223090000_contributor_consent_count.sql` and read its last two numbers: that is all the clean-up erases.
2. Run `20261223090000_contributor_consent_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
   "canceling statement due to lock timeout" means a table was busy for more than 5 seconds: wait a minute and run
   the whole file again.
3. Run `20261223090000_contributor_consent_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 11 rows, all `ok = t`.
4. If `backup_reader` has been applied by then, run `migrations/20261022100000_backup_reader.sql` again: it now names
   the new table. `.github/workflows/backup.yml` names its tables too and needs the new one added.
5. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'contributor_consent';`) in
   `migrations/README.md`, add `20261223090000_contributor_consent` to `APPLIED` in `verify/ledger.sh` and rewrite the
   snapshot (`--write`, on Postgres 17). The generated types already have it.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261223090000_contributor_consent_revert.sql` before anyone agrees. After that the
  answers are the only proof of what people chose, so fix forward with a new migration instead.

# Applying box_bound_and_entry_points to the live project

**Applied on 2026-12-23** (ledger `20261223121708`); its check passed, 6 rows all `t`. Kept for the record; do not reapply.

Ticket 02 of the plan for station entry points and a bound on a hotspot's box. It adds an empty
column, `stop.bound`, and an empty table, `stop_entry_point`, and teaches the four functions that carry a hotspot's
draft about both. No row changes and nothing an editor or commuter sees does either. The studio already out sends
neither field, and a field left out leaves what is stored as it is. It does not need `contributor_consent`, nor the
other way round: apply them in either order.

| File | What it does |
| --- | --- |
| `20261223100000_box_bound_and_entry_points_apply.sql` | One transaction. Checks this has not run and that the four functions it replaces are the ones in `schema/snapshot.sql`. Applies `migrations/20261223100000_box_bound_and_entry_points.sql` (carried unchanged; `verify/entry-points.sh` checks the copy). Checks the table's policies and grants, and that no box took a bound. Writes the ledger row `box_bound_and_entry_points`. Any failed check raises and nothing is changed. A second run stops at the first check. |
| `20261223100000_box_bound_and_entry_points_check.sql` | Part one adds a test editor and five boxes, publishes, unpublishes, takes down and puts back, and rolls all of it back. Part two is read-only: 6 rows, all `ok` should be `t`. |
| `20261223100000_box_bound_and_entry_points_revert.sql` | One transaction: the column, the table and the new function go, the four functions come back as they were, and the ledger row goes. Refuses, changing nothing, while any box has a bound, any station an entry point, or a draft holds either. Safe to run twice. |

## Steps

1. Run `20261223100000_box_bound_and_entry_points_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
   "canceling statement due to lock timeout" means a table was busy for more than 5 seconds: wait a minute and run
   the whole file again.
2. Run `20261223100000_box_bound_and_entry_points_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 6 rows, all
   `ok = t`.
3. Only then may the code that reads the new column and table be merged: the publish names them.
4. If `backup_reader` has been applied by then, run `migrations/20261022100000_backup_reader.sql` again: it now names
   the new table. `.github/workflows/backup.yml` names its tables too and needs the new one added.
5. Record the ledger version
   (`select version from supabase_migrations.schema_migrations where name = 'box_bound_and_entry_points';`) in
   `migrations/README.md`, add `20261223100000_box_bound_and_entry_points` to `APPLIED` in `verify/ledger.sh` and rewrite
   the snapshot (`--write`, on Postgres 17). The generated types already have it.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Applied, and it must be withdrawn: run `20261223100000_box_bound_and_entry_points_revert.sql`. Once bounds or entry points are in
  use it refuses; clear them in the studio first. Withdraw the code that reads them before it.

# Applying publish_reader to the live project

**Not applied live.** The first of two; `.scratch/close-database-reads/spec.md` has the owner's steps for both, in order.
It gives the nightly publish a login that can read the published map's columns and nothing else. Nothing changes for
anyone else, and the publish uses it only once its secret is set.

| File | What it does |
| --- | --- |
| `20261224090000_publish_reader_apply.sql` | One transaction. Checks this has not run and that the six map tables are there with row level security on. Applies `migrations/20261224090000_publish_reader.sql` (carried unchanged; `verify/close-map-reads.sh` checks the copy). Checks the login has no power beyond reading exactly those columns. Writes the ledger row `publish_reader`. Any failed check raises and nothing is changed. A second run stops at the first check. |
| `20261224090000_publish_reader_check.sql` | Part one adds a test editor, routes and hotspots, approved and taken down, reads them as `publish_reader`, tries every read and write it must not have, and rolls all of it back. Part two is read-only: 5 rows, all `ok` should be `t`. |
| `20261224090000_publish_reader_revert.sql` | One transaction: the policies, the grants, the login and the ledger row go. Refuses, changing nothing, while `close_map_reads` is applied. Safe to run twice. |

## Steps

1. Run `20261224090000_publish_reader_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261224090000_publish_reader_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 5 rows, all
   `ok = t`.
3. Set the password, in a query that is not saved: `alter role publish_reader with password '…';`. It goes in the secret
   `PUBLISH_DATABASE_URL` of the `publish` environment and nowhere else.
4. Record the ledger version (`select version from supabase_migrations.schema_migrations where name = 'publish_reader';`) in
   `migrations/README.md`, add `20261224090000_publish_reader` to `APPLIED` in `verify/ledger.sh` and rewrite the snapshot.

# Applying close_map_reads to the live project

**Not applied live.** The second of two. It stops the publishable key, and anyone signed in who is no editor, reading
`route`, `route_variant`, `stop`, `route_stop`, `stop_entry_point` and `takedown`. **Apply it only after a Publish map run
on `main` has said "Read as publish_reader"**: sooner, the nightly publish stops.

| File | What it does |
| --- | --- |
| `20261224090100_close_map_reads_apply.sql` | One transaction. Refuses, changing nothing, unless `publish_reader` is applied, the owner has changed `'no'` to `'yes'` on its `set_config` line, the policies it drops are the ones the undo puts back, and `publish_reader` reads exactly the rows the publishable key does, and not none. Applies `migrations/20261224090100_close_map_reads.sql` (carried unchanged). Checks the tables are closed and that `publish_reader` still reads the same rows. Writes the ledger row `close_map_reads`. A second run stops at the first check. |
| `20261224090100_close_map_reads_check.sql` | Part one adds test users, routes and hotspots; the publishable key must be refused on all six tables, someone signed in and a phone's anonymous sign-in must read no row, an editor every row, `publish_reader` the published ones; an editor unpublishes and publishes a route. All of it is rolled back. Part two is read-only: 6 rows, all `ok` should be `t`. |
| `20261224090100_close_map_reads_revert.sql` | One transaction: the grants and the six policies come back as they were, and the ledger row goes. Safe to run twice. |

## Steps

1. Paste `20261224090100_close_map_reads_apply.sql`, change `'no'` to `'yes'` in the editor, never in the repo's copy, and
   run it. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261224090100_close_map_reads_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 6 rows, all
   `ok = t`.
3. Run Publish map once more on `main`: green, "Read as publish_reader".
4. Record the ledger version, add `20261224090100_close_map_reads` to `APPLIED` and rewrite the snapshot, as above. Remove
   the read with the publishable key from `scripts/publish/read-database.mjs`.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- The publish cannot sign in: run `20261224090100_close_map_reads_revert.sql`, delete the secret `PUBLISH_DATABASE_URL`, and
  run Publish map: it reads with the publishable key again.

# Applying signboard_library to the live project

**Applied live on 2026-12-27**, steps 1 to 4. The signboard library (`.scratch/signboard-library/spec.md`, ADR 0022): two tables,
`public.signboard` (one row a picture) and `public.signboard_stop` (the hotspots it is offered at), and then the
signboards the routes already show, brought into them. No route changes, nor what any commuter sees: a direction's own
list of file names is still what the publish reads. Until it is applied the studio's signboards work as they did.

| File | What it does |
| --- | --- |
| `20261224100000_signboard_library_apply.sql` | One transaction. Checks this has not run. Applies `migrations/20261224100000_signboard_library.sql` (carried unchanged; `verify/signboard-library.sh` checks the copy). Checks the six rules and that each role holds exactly its privileges, column by column. Writes the ledger row `signboard_library`. Any failed check raises and nothing is changed. A second run stops at the first check. |
| `20261224100000_signboard_library_check.sql` | Part one adds test editors, an account that is no editor, two hotspots and a few signboards, and rolls all of it back: one picture is refused twice, a file name belongs to one signboard, only an editor reads or writes. Part two is read-only: 7 rows, all `ok` should be `t`. |
| `20261224110000_old_signboards_apply.sql` | One transaction, no ledger row. Brings in the 23 pictures of the 39 published files, each with all its file names, a name, and its hotspots where the picture names one plainly. Never touches a route. May be run again: a signboard already there keeps its name, its hotspots and whether it was taken out. |
| `20261224110000_old_signboards_check.sql` | Read-only, one table of 27 rows, all `ok` should be `t`: 4 checks, then the 23 pictures, found by fingerprint whoever added them, each with its hotspots and how many directions list it. |
| `20261224110000_old_signboards_revert.sql` | One transaction: those 23 go again. Refuses, changing nothing, once an editor has changed one. Safe to run twice. |
| `20261224100000_signboard_library_revert.sql` | One transaction: the tables, their functions and the ledger row go. Refuses, changing nothing, while the library holds a signboard. Safe to run twice. |

## Steps

1. Run `20261224100000_signboard_library_apply.sql`. It ends with `COMMIT`; an error means nothing changed.
2. Run `20261224100000_signboard_library_check.sql`: part one ends with `ROLLBACK` and no error; part two gives 7 rows, all
   `ok = t`.
3. Run `20261224110000_old_signboards_apply.sql`, then `20261224110000_old_signboards_check.sql`: its 27 rows are all
   `ok = t`. `f` on row 3 means a signboard was published since 2026-12-24: it still shows on its route, and can be
   added to the library in the studio.
4. Run `migrations/20261022100000_backup_reader.sql` again: it now names both tables. `.github/workflows/backup.yml` names
   its tables too, and needs both added after that, never before: a dump of a table the role cannot read fails.
5. Record the ledger version (`select version from supabase_migrations.schema_migrations where name = 'signboard_library';`)
   in `migrations/README.md`, add `20261224100000_signboard_library` to `APPLIED` in `verify/ledger.sh` before
   `backup_reader`, and rewrite the snapshot (`--write`, on Postgres 17). The generated types already have it.

## Recovery

- Apply failed: nothing changed. The message names what it found.
- Withdraw it: run `20261224110000_old_signboards_revert.sql`, then `20261224100000_signboard_library_revert.sql`. Routes keep
  their signboards, and the studio goes back to working as it did before the library.
