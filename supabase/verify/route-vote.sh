#!/usr/bin/env bash
# The route_vote migration (ADR 0017) on databases of its own, each built as live has it: every
# migration in ledger.sh, then what a Supabase project has and bootstrap.sql leaves out (the
# sign-ins, auth.sessions, and auth.users' deleted_at and banned_until). On the first: the apply
# file carries the migration unchanged; it runs twice (the second must stop and change nothing);
# the check's rolled-back part raises nothing and its 7 read-only rows are all true; then each cap
# answers its word at its edge: an account's 10 a minute and 200 a day (slow_down), everyone's 300
# a minute (busy) and 20,000 a day (full), and 200,000 votes in all (full), where changing a vote
# already there is still taken. On the second: the revert refuses while a vote is kept, changing
# nothing; with none it runs twice, the schema equals one the migration never touched, vote_sender
# and vote_counter are gone, and re-applying passes the check.
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/route-vote.sh
set -euo pipefail
cd "$(dirname "$0")"
export PSQL=${PSQL:?set PSQL to a psql command for a disposable server}
PG_DUMP=${PG_DUMP:-${PSQL/psql/pg_dump}}
NAME=20261217090000_route_vote
apply() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
q() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt "$@"; }
source ./ledger.sh
OWNER=7e7e7e86-0000-4000-8000-0000000000ee
fresh() {
  $PSQL -d postgres -qc "set client_min_messages = warning" -c "drop database if exists $DB" -c "create database $DB"
  # A server run.sh has already used has the roles bootstrap.sql would make.
  if [ "$($PSQL -d postgres -qAtc "select count(*) from pg_roles where rolname = 'service_role'")" = 1 ]; then
    sed '/^create role/d;/^grant anon, authenticated/d' bootstrap.sql | apply
  else
    apply < bootstrap.sql
  fi
  apply_ledger
  apply -c "alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz" \
    -c "create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade, not_after timestamptz)" \
    -c "insert into auth.users (id, is_anonymous) values ('$OWNER', false)"
}
# The check: part one rolled back with no error, part two 7 rows, every one t.
checked() {
  local out rows
  out=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -F ' | ' < ../apply/${NAME}_check.sql 2>&1) \
    || { echo "FAILED: the check: $(echo "$out" | grep -E 'ERROR' | head -3)"; exit 1; }
  rows=$(echo "$out" | grep -E '^[0-9]+ \| ')
  [ "$(echo "$rows" | wc -l)" = 7 ] || { echo "FAILED: the check gave $(echo "$rows" | wc -l) rows: $out"; exit 1; }
  ! echo "$rows" | grep -v ' | t$' || { echo 'FAILED: the check'; exit 1; }
}
ledger() { q -c "select count(*) from supabase_migrations.schema_migrations where name = 'route_vote'"; }
schema() { $PG_DUMP -d "$DB" --schema-only | grep -Ev '^.(un)?restrict '; }
# Account n (1 to 1000) is ...0001nnnn, its sign-in ...0002nnnn; route n (1 to 210) is ...0003nnnn.
id() { printf '7e7e7e86-0000-4000-8000-%04d%08d' "$1" "$2"; }
cast() { q -c "select vote.cast_route_vote('$(id 1 "$1")', '$(id 2 "$1")', '$(id 3 "$2")', '${3:-yes}')"; }
expect() { local got; got=$(cast "$1" "$2" "${4:-yes}"); [ "$got" = "$3" ] || { echo "FAILED: $5: $got, not $3"; exit 1; }; }

sed -n "/^-- >>> supabase\/migrations\/${NAME}.sql/,/^-- <<< /p" ../apply/${NAME}_apply.sql | sed '1d;$d' \
  | diff -q - ../migrations/${NAME}.sql >/dev/null \
  || { echo "FAILED: apply/${NAME}_apply.sql does not carry the migration unchanged"; exit 1; }

export DB=verify_route_vote
fresh
out=$(apply < ../apply/${NAME}_apply.sql || true)
[ -z "$out" ] || { echo "FAILED: applying: $out"; exit 1; }
out=$(apply < ../apply/${NAME}_apply.sql || true)
echo "$out" | grep -q 'already applied. Nothing was changed' || { echo "FAILED: a second apply did not stop: $out"; exit 1; }
# Hyperdrive's pool is 5 at least and its limit soft: the Worker's role must allow more.
[ "$(q -c "select rolconnlimit from pg_roles where rolname = 'vote_sender'")" = 10 ] \
  || { echo 'FAILED: vote_sender does not allow 10 connections'; exit 1; }
[ "$(ledger)" = 1 ] || { echo "FAILED: $(ledger) ledger rows for route_vote"; exit 1; }
checked
# The counts as the publish reads them: vote_counter runs the function, and anon may not.
[ "$(q -c "set role vote_counter" -c "select count(*) from vote.route_vote_counts()")" = 0 ] \
  || { echo 'FAILED: vote_counter could not read the counts'; exit 1; }
out=$($PSQL -d "$DB" -qAt -c "set role anon" -c "select count(*) from vote.route_vote_counts()" 2>&1 || true)
echo "$out" | grep -q 'permission denied' || { echo "FAILED: anon read the counts: $out"; exit 1; }

apply -c "insert into auth.users (id, is_anonymous)
            select ('7e7e7e86-0000-4000-8000-0001' || lpad(n::text, 8, '0'))::uuid, false from generate_series(1, 1000) n" \
  -c "insert into auth.sessions (id, user_id)
        select ('7e7e7e86-0000-4000-8000-0002' || lpad(n::text, 8, '0'))::uuid,
               ('7e7e7e86-0000-4000-8000-0001' || lpad(n::text, 8, '0'))::uuid from generate_series(1, 1000) n" \
  -c "insert into public.route (id, owner_id, signboard, is_loop)
        select ('7e7e7e86-0000-4000-8000-0003' || lpad(n::text, 8, '0'))::uuid, '$OWNER', 'Vote cap ' || n, true
        from generate_series(1, 210) n"
# Rows written straight in, as postgres: accounts $1..$2 on routes $3..$4, last changed $5 ago.
fill() {
  apply -c "insert into public.route_vote (user_id, route_id, answer, created_at, updated_at)
    select ('7e7e7e86-0000-4000-8000-0001' || lpad(u::text, 8, '0'))::uuid,
           ('7e7e7e86-0000-4000-8000-0003' || lpad(r::text, 8, '0'))::uuid, 'yes', now() - interval '$5', now() - interval '$5'
    from generate_series($1, $2) u, generate_series($3, $4) r"
}

for r in $(seq 1 10); do expect 1 "$r" saved yes "an account's vote $r of 10 in a minute"; done
expect 1 11 slow_down yes "an account's eleventh in a minute"
expect 1 1 slow_down no "a change past an account's minute"
apply -c "update public.route_vote set updated_at = now() - interval '2 minutes'"
expect 1 11 saved yes "an account's vote once the minute has passed"
expect 1 11 saved yes "the same answer again"
apply -c "truncate public.route_vote"
fill 2 2 1 200 '1 hour'
expect 2 201 slow_down yes "an account's 201st in a day"
apply -c "truncate public.route_vote"
fill 3 302 1 1 '10 seconds'
expect 1000 2 busy yes "everyone's 301st in a minute"
apply -c "truncate public.route_vote"
fill 1 100 1 200 '1 hour'
expect 1000 201 full yes "everyone's 20,001st in a day"
apply -c "truncate public.route_vote"
fill 1 1000 1 200 '2 days'
expect 1000 201 full yes "a new vote past 200,000"
expect 1000 1 saved no "a changed vote past 200,000"
[ "$(q -c "select answer from public.route_vote where user_id = '$(id 1 1000)' and route_id = '$(id 3 1)'")" = no ] \
  || { echo 'FAILED: the changed vote was not kept'; exit 1; }
apply -c "truncate public.route_vote"
echo 'route_vote: applied (a second run stops whole), the check passed, every cap answers at its edge'

# The revert drops vote_sender and vote_counter, which this database's grants would hold on to.
$PSQL -d postgres -qc "set client_min_messages = warning" -c "drop database $DB"
DB=verify_route_vote_revert
fresh
schema > /tmp/route-vote-before.sql
apply < ../apply/${NAME}_apply.sql
apply -c "insert into auth.sessions (id, user_id) values ('$(id 2 1)', '$OWNER')" \
  -c "insert into public.route (id, owner_id, signboard, is_loop) values ('$(id 3 1)', '$OWNER', 'Vote revert', true)"
[ "$(q -c "select vote.cast_route_vote('$OWNER', '$(id 2 1)', '$(id 3 1)', 'yes')")" = saved ] \
  || { echo 'FAILED: the vote the revert should refuse over was not saved'; exit 1; }
out=$(apply < ../apply/${NAME}_revert.sql || true)
echo "$out" | grep -q 'the table holds votes. Nothing was changed' || { echo "FAILED: revert ran over a vote: $out"; exit 1; }
[ "$(ledger)" = 1 ] || { echo 'FAILED: a refused revert removed the ledger row'; exit 1; }
apply -c "delete from public.route_vote" -c "delete from public.route where id = '$(id 3 1)'" \
  -c "delete from auth.sessions"
apply < ../apply/${NAME}_revert.sql
apply < ../apply/${NAME}_revert.sql
schema > /tmp/route-vote-after.sql
diff -q /tmp/route-vote-before.sql /tmp/route-vote-after.sql >/dev/null \
  || { echo 'FAILED: the schema after revert differs'; diff /tmp/route-vote-before.sql /tmp/route-vote-after.sql | head -20; exit 1; }
[ "$(ledger)" = 0 ] || { echo 'FAILED: revert left the ledger row'; exit 1; }
[ "$(q -c "select count(*) from pg_roles where rolname in ('vote_sender', 'vote_counter')")" = 0 ] \
  || { echo 'FAILED: revert left vote_sender or vote_counter'; exit 1; }
apply < ../apply/${NAME}_apply.sql
checked
echo 'route_vote revert: refused over a vote, then schema as before (twice), ledger row and both roles gone, re-apply passes the check'
