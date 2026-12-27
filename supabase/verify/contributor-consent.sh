#!/usr/bin/env bash
# The contributor_consent migration on databases of its own, each built as live had it before it
# (ledger.sh). On the first: rides as they are stored today, one left by a deleted account with its
# note still there; the count file counts it; the apply refuses, changing nothing, over a function
# that is not the snapshot's, and gives up while a table it changes is busy; then it runs twice (the
# second must stop and change nothing), the clean-up touched the deleted account's ride alone, the
# check's rolled-back part raises nothing and its 11 read-only rows are all true, the check of
# keep_uploads_on_user_delete, whose function it replaces, still passes, anon runs nothing, and the
# backup role reads the new table. On the second, in time that passes: a ride takes a choice turned
# on before it began, and no other; and two calls at once: a ride being saved against withdrawing,
# deleting the rides and turning a choice off, one phone turning selling off against another turning
# training on, a claim against withdrawing, and an editor's use against withdrawing. On the third: the
# revert refuses over an answer and over a marked ride, changing nothing; with neither it runs twice,
# the schema equals one the migration never touched, and re-applying passes the check.
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/contributor-consent.sh
set -euo pipefail
cd "$(dirname "$0")"
export PSQL=${PSQL:?set PSQL to a psql command for a disposable server}
PG_DUMP=${PG_DUMP:-${PSQL/psql/pg_dump}}
NAME=20261223090000_contributor_consent
apply() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
source ./ledger.sh
ANA=7e7e7e90-0000-0000-0000-0000000000f1
BEN=7e7e7e90-0000-0000-0000-0000000000f2
CAR=7e7e7e90-0000-0000-0000-0000000000f3
DAN=7e7e7e90-0000-0000-0000-0000000000f4
EVE=7e7e7e90-0000-0000-0000-0000000000f5
FAY=7e7e7e90-0000-0000-0000-0000000000f6
EDITOR=7e7e7e90-0000-0000-0000-0000000000f7
# Two phones without an account.
PHONE1=7e7e7e90-0000-0000-0000-0000000000f8
PHONE2=7e7e7e90-0000-0000-0000-0000000000f9
RIDE=7e7e7e90-0000-0000-0000-000000000d
fail() { echo "FAILED: $*"; exit 1; }
fresh() {
  $PSQL -d postgres -qc "set client_min_messages = warning" -c "drop database if exists $DB" -c "create database $DB"
  # A server run.sh has already used has the roles bootstrap.sql would make.
  if [ "$($PSQL -d postgres -qAtc "select count(*) from pg_roles where rolname = 'service_role'")" = 1 ]; then
    sed '/^create role/d;/^grant anon, authenticated/d' bootstrap.sql | apply
  else
    apply < bootstrap.sql
  fi
  apply_ledger "$NAME"
  apply -c "insert into auth.users (id, is_anonymous) values ('$ANA', false), ('$BEN', false), ('$CAR', false),
    ('$DAN', false), ('$EVE', false), ('$FAY', false), ('$EDITOR', false), ('$PHONE1', true), ('$PHONE2', true)"
}
# A paste-file check: its rolled-back part raises nothing, and its read-only rows are all t.
checked() {
  local out rows
  out=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -F ' | ' < "../apply/$1_check.sql" 2>&1) \
    || fail "$1_check.sql: $(echo "$out" | grep -E 'ERROR|FAILED' | head -3)"
  rows=$(echo "$out" | grep -E '^[0-9]+ \| ')
  [ "$(echo "$rows" | wc -l)" = "$2" ] || fail "$1_check.sql gave $(echo "$rows" | wc -l) rows"
  ! echo "$rows" | grep -v ' | t$' || fail "$1_check.sql"
}
value() { $PSQL -d "$DB" -qAt -c "$1"; }
ledger() { value "select count(*) from supabase_migrations.schema_migrations where name = 'contributor_consent'"; }
schema() { $PG_DUMP -d "$DB" --schema-only | grep -Ev '^.(un)?restrict '; }
# SQL that acts as a signed-in user, and that sends ride $1 with a note on its one stop: made under
# text $2, begun $3 and ended $4 ago.
as() { echo "set role authenticated; select set_config('request.jwt.claim.sub', '$1', false);"; }
send() {
  echo "select public.save_contribution(jsonb_build_object('id', '$RIDE$1', 'format_version', 2,
    'rules_version', 2, 'consent_version', ${2:-4}, 'started_at', now() - interval '${3:-2 hours}',
    'ended_at', now() - interval '${4:-1 hour}', 'sent_at', now(), 'distance_m', 100, 'moving_s', 60,
    'standing_s', 10, 'lost_s', 0, 'point_count', 0,
    'events', '[{\"kind\":\"mark\",\"at\":10,\"note\":\"verify words\"}]'::jsonb));"
}
quiet() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q -o /dev/null; }
# What stands on stdin, in one transaction that stays open 3 seconds more: run it with &, then
# meet it with something else after a second.
slowly() { { echo 'begin;'; cat; echo 'select pg_sleep(3); commit;'; } | quiet; }
# Ride 1 is Ana's; ride 2 was Ben's, who deleted his account.
rides() {
  { as $ANA; send 01; } | quiet
  { as $BEN; send 02; echo 'select public.delete_my_account(false);'; } | quiet
}

sed -n "/^-- >>> supabase\/migrations\/${NAME}.sql/,/^-- <<< /p" ../apply/${NAME}_apply.sql | sed '1d;$d' \
  | diff -q - ../migrations/${NAME}.sql >/dev/null \
  || fail "apply/${NAME}_apply.sql does not carry the migration unchanged"

export DB=verify_contributor_consent
fresh
rides
[ "$(value "select events -> 0 ->> 'note' from public.contribution where unlinked")" = 'verify words' ] \
  || fail 'a deleted account left no note: the gap this closes is not there'
[ "$($PSQL -d "$DB" -qAt < ../apply/${NAME}_count.sql)" = '2|1|1|1' ] \
  || fail "the count: $($PSQL -d "$DB" -qAt < ../apply/${NAME}_count.sql)"
apply -c "alter function private.can_contribute() rename to can_contribute_away" \
  -c "create function private.can_contribute() returns boolean language sql as 'select true'"
out=$(apply < ../apply/${NAME}_apply.sql || true)
echo "$out" | grep -q 'can_contribute() is not as the schema snapshot has it' || fail "applied over a changed function: $out"
[ "$(ledger)" = 0 ] || fail 'a refused apply wrote the ledger row'
[ -z "$(value "select to_regclass('public.contributor_consent')")" ] || fail 'a refused apply left the table'
apply -c 'drop function private.can_contribute()' \
  -c 'alter function private.can_contribute_away() rename to can_contribute'
echo 'begin; lock table public.contribution in access share mode; select pg_sleep(9); commit;' | quiet &
busy=$!
sleep 1
out=$(apply < ../apply/${NAME}_apply.sql || true)
echo "$out" | grep -q 'canceling statement due to lock timeout' || fail "the apply waited on a busy table: $out"
[ "$(ledger)" = 0 ] || fail 'an apply that gave up wrote the ledger row'
[ -z "$(value "select to_regclass('public.contributor_consent')")" ] || fail 'an apply that gave up left the table'
wait $busy
out=$(apply < ../apply/${NAME}_apply.sql || true)
[ -z "$out" ] || fail "applying: $out"
out=$(apply < ../apply/${NAME}_apply.sql || true)
echo "$out" | grep -q 'already applied. Nothing was changed' || fail "a second apply did not stop: $out"
[ "$(ledger)" = 1 ] || fail "$(ledger) ledger rows for contributor_consent"
[ "$(value "select events from public.contribution where unlinked and account_deleted_at is not null and consent_withdrawn_at is null")" = '[{"at": 10, "kind": "mark"}]' ] \
  || fail 'the clean-up of a deleted account'"'"'s ride'
[ "$(value "select events -> 0 ->> 'note' from public.contribution where not unlinked and consent_withdrawn_at is null and account_deleted_at is null and not may_sell and not may_train")" = 'verify words' ] \
  || fail 'the clean-up touched a living account'"'"'s ride'
checked $NAME 11
checked 20261105180000_keep_uploads_on_user_delete 3
[ "$(value 'select count(*) from public.contribution')" = 2 ] || fail 'a check left rows behind'
bad=$($PSQL -d "$DB" -qAt < anon-functions.sql)
[ -z "$bad" ] || fail "anon may run $bad"
apply < ../migrations/20261022100000_backup_reader.sql
[ "$(value "select has_table_privilege('backup_reader', 'public.contributor_consent', 'select')")" = t ] \
  || fail 'the backup role cannot read contributor_consent'
$PSQL -d postgres -qc "drop database $DB" -c 'drop role backup_reader'
echo 'contributor_consent: counted, refused over a changed function and a busy table, applied (a second run stops whole), the clean-up touched the deleted ride alone, the checks passed, the backup reads it'

DB=verify_contributor_consent_race
fresh
apply < ../apply/${NAME}_apply.sql
# All already contributors, so two calls meet at the row's lock and not at its insert.
apply -c "insert into public.contributor (id) values ('$ANA'), ('$BEN'), ('$CAR'), ('$DAN'), ('$EVE'), ('$FAY')" \
  -c "insert into private.editor (user_id) values ('$EDITOR')"
uses() { value "select may_sell || ' ' || may_train from public.contribution where id = '${RIDE}$1'"; }
withdrawn() { value "select consent_withdrawn_at is not null from public.contribution where id = '${RIDE}$1'"; }
stored() { value "select count(*) from public.contribution where id = '${RIDE}$1'"; }

# In time that passes: begun after the choices were turned on, and begun before.
{ as $DAN; echo 'select public.give_consent(5::smallint, true, true, true);'; } | quiet
sleep 3
{ as $DAN; send 11 5 '1 second' '0 seconds'; send 12 5 '1 hour' '1 second'; } | quiet
[ "$(uses 11)" = 'true true' ] || fail "a ride begun after the yes: $(uses 11)"
[ "$(uses 12)" = 'false false' ] || fail "a ride begun before the yes and sent after it: $(uses 12)"
# A choice turned off while a ride is being saved: it waits, then turns that ride to no.
{ as $DAN; send 13 5 '1 second' '0 seconds'; } | slowly &
other=$!
sleep 1
{ as $DAN; echo 'select public.set_consent_choices(false, true);'; } | quiet
wait $other
[ "$(uses 13)" = 'false true' ] || fail "a ride saved while a choice is turned off: $(uses 13)"
# And a ride sent while that is committing: it waits, then takes the no.
{ as $DAN; echo 'select public.set_consent_choices(false, false);'; } | slowly &
other=$!
sleep 1
{ as $DAN; send 14 5 '1 second' '0 seconds'; } | quiet
wait $other
[ "$(uses 14)" = 'false false' ] || fail "a ride sent while a choice is turned off: $(uses 14)"

# Two phones, one box each: selling is on, one turns it off while the other, which still shows it on,
# turns training on. The second waits, then builds on the first. Told of neither, nothing is added.
choices() { value "select may_sell || ' ' || may_train from public.contributor_consent where contributor_id = '$DAN' order by id desc limit 1"; }
answers() { value "select count(*) from public.contributor_consent where contributor_id = '$DAN'"; }
{ as $DAN; echo 'select public.set_consent_choices(may_sell => true);'; } | quiet
[ "$(choices)" = 'true false' ] || fail "selling turned on alone: $(choices)"
{ as $DAN; echo 'select public.set_consent_choices(may_sell => false);'; } | slowly &
other=$!
sleep 1
{ as $DAN; echo 'select public.set_consent_choices(may_train => true);'; } | quiet
wait $other
[ "$(choices)" = 'false true' ] || fail "selling turned off on one phone while another turns training on: $(choices)"
before=$(answers)
{ as $DAN; echo 'select public.set_consent_choices(); select public.set_consent_choices(null, null);'; } | quiet
[ "$(answers)" = "$before" ] && [ "$(choices)" = 'false true' ] || fail "no choice named: $before answers, then $(answers)"

# A ride being saved when its person withdraws: the withdrawal waits, then marks it.
{ as $ANA; send 03; } | slowly &
other=$!
sleep 1
{ as $ANA; echo 'select public.withdraw_consent();'; } | quiet
wait $other
[ "$(withdrawn 03)" = t ] || fail 'a ride saved during the withdrawal was not marked'
# The same meeting with the deletion: it waits for the ride being saved, then deletes that too.
{ as $CAR; send 05; } | slowly &
other=$!
sleep 1
{ as $CAR; echo 'select public.withdraw_consent(delete_rides => true);'; } | quiet
wait $other
[ "$(stored 05)" = 0 ] || fail 'a ride saved during the withdrawal outlived the deletion of the rides'
# A withdrawal still committing when a ride is sent: the ride waits, then is refused.
{ as $BEN; echo 'select public.withdraw_consent();'; } | slowly &
other=$!
sleep 1
out=$({ as $BEN; send 04; } | quiet 2>&1 || true)
wait $other
echo "$out" | grep -q 'consent_withdrawn' || fail "a ride sent during a withdrawal was not refused: $out"
[ "$(stored 04)" = 0 ] || fail 'the refused ride was stored'

# A phone's rides being claimed when the account withdraws, then the other way round: marked both ways.
token() { { as "$1"; echo 'select public.begin_claim();'; } | $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt | tail -1; }
{ as $PHONE1; send 21; } | quiet
{ as $PHONE2; send 22; } | quiet
claim=$(token $PHONE1)
{ as $EVE; echo "select public.finish_claim('$claim');"; } | slowly &
other=$!
sleep 1
{ as $EVE; echo 'select public.withdraw_consent();'; } | quiet
wait $other
[ "$(withdrawn 21)" = t ] || fail 'a ride claimed while the account withdraws was not marked'
claim=$(token $PHONE2)
{ as $FAY; send 23; } | quiet
{ as $FAY; echo 'select public.withdraw_consent();'; } | slowly &
other=$!
sleep 1
{ as $FAY; echo "select public.finish_claim('$claim');"; } | quiet &
claimer=$!
# An editor's use of a ride whose withdrawal is committing waits, then is refused.
out=$({ as $EDITOR; echo "insert into public.contribution_use (contribution_id, kind, subject_id)
  values ('${RIDE}23', 'direction', '$FAY');"; } | quiet 2>&1 || true)
wait $other
wait $claimer
[ "$(withdrawn 22)" = t ] || fail 'a ride claimed as a withdrawal commits was not marked'
echo "$out" | grep -q 'ride_withdrawn' || fail "a ride was used while its person withdraws: $out"
echo 'contributor_consent: a ride takes a choice turned on before it began; saving, choosing, claiming and using each hold against a choice turned off or a withdrawal at the same moment; one choice changed leaves the other'

DB=verify_contributor_consent_revert
fresh
rides
schema > /tmp/contributor-consent-before.sql
apply < ../apply/${NAME}_apply.sql
{ as $ANA; echo 'select public.withdraw_consent();'; } | quiet
out=$(apply < ../apply/${NAME}_revert.sql || true)
echo "$out" | grep -q 'people have agreed or withdrawn. Nothing was changed' || fail "revert ran over an answer: $out"
apply -c 'delete from public.contributor_consent'
out=$(apply < ../apply/${NAME}_revert.sql || true)
echo "$out" | grep -q 'rides carry a choice or a withdrawal. Nothing was changed' || fail "revert ran over a marked ride: $out"
[ "$(ledger)" = 1 ] || fail 'a refused revert removed the ledger row'
apply -c 'update public.contribution set consent_withdrawn_at = null where not unlinked'
out=$(apply < ../apply/${NAME}_revert.sql || true)
[ -z "$out" ] || fail "reverting: $out"
out=$(apply < ../apply/${NAME}_revert.sql || true)
[ -z "$out" ] || fail "reverting twice: $out"
schema > /tmp/contributor-consent-after.sql
diff -q /tmp/contributor-consent-before.sql /tmp/contributor-consent-after.sql >/dev/null \
  || { diff /tmp/contributor-consent-before.sql /tmp/contributor-consent-after.sql | head -20; fail 'the schema after revert differs'; }
[ "$(ledger)" = 0 ] || fail 'revert left the ledger row'
[ "$(value 'select count(*) from public.contribution')" = 2 ] || fail 'revert lost a ride'
apply < ../apply/${NAME}_apply.sql
checked $NAME 11
echo 'contributor_consent revert: refused over an answer and a marked ride, then schema as before (twice), rides kept, ledger row gone, re-apply passes the check'
