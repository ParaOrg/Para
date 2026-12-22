#!/usr/bin/env bash
# The box_bound_and_entry_points migration on databases of its own, each built as live had it before
# it (ledger.sh). On the first: the apply refuses, changing nothing, over a function that is not the
# snapshot's; then it runs twice (the second must stop and change nothing), the publish's own reads
# answer the same rows as before it, the check's rolled-back part raises nothing and its 6 read-only
# rows are all true, anon runs nothing new, and the backup role reads the new table. On the second:
# the revert refuses, changing nothing, over a bound, over an entry point and over a draft that holds
# them; with none it runs twice, the schema equals one the migration never touched, and re-applying
# passes the check.
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/entry-points.sh
set -euo pipefail
cd "$(dirname "$0")"
export PSQL=${PSQL:?set PSQL to a psql command for a disposable server}
PG_DUMP=${PG_DUMP:-${PSQL/psql/pg_dump}}
NAME=20261223100000_box_bound_and_entry_points
apply() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
source ./ledger.sh
OWNER=7e7e7e91-0000-0000-0000-0000000000f1
ROAD=7e7e7e91-0000-0000-0000-0000000000f2
STATION=7e7e7e91-0000-0000-0000-0000000000f3
POINT='{"type":"Point","coordinates":[121.4,14.6]}'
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
  apply -c "insert into auth.users (id, is_anonymous) values ('$OWNER', false)" \
    -c "insert into public.stop (id, owner_id, name, kind, line, point) values
          ('$ROAD', '$OWNER', 'Verify road', 'hintuan', null, '$POINT'),
          ('$STATION', '$OWNER', 'Verify station', 'hintuan', 'LRT-1', '$POINT')"
}
# The check: part one rolled back with no error, part two 6 rows, every one t.
checked() {
  local out rows
  out=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -F ' | ' < ../apply/${NAME}_check.sql 2>&1) \
    || fail "the check: $(echo "$out" | grep -E 'ERROR|FAILED' | head -3)"
  rows=$(echo "$out" | grep -E '^[0-9]+ \| ')
  [ "$(echo "$rows" | wc -l)" = 6 ] || fail "the check gave $(echo "$rows" | wc -l) rows: $out"
  ! echo "$rows" | grep -v ' | t$' || fail 'the check'
}
value() { $PSQL -d "$DB" -qAt -c "$1"; }
ledger() { value "select count(*) from supabase_migrations.schema_migrations where name = 'box_bound_and_entry_points'"; }
schema() { $PG_DUMP -d "$DB" --schema-only | grep -Ev '^.(un)?restrict '; }
reads() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt < publish-reads.sql; }
refuses() {
  local out
  out=$(apply < ../apply/${NAME}_revert.sql || true)
  echo "$out" | grep -q "$1. Nothing was changed" || fail "the revert ran where $1: $out"
  [ "$(ledger)" = 1 ] || fail 'a refused revert removed the ledger row'
}

sed -n "/^-- >>> supabase\/migrations\/${NAME}.sql/,/^-- <<< /p" ../apply/${NAME}_apply.sql | sed '1d;$d' \
  | diff -q - ../migrations/${NAME}.sql >/dev/null \
  || fail "apply/${NAME}_apply.sql does not carry the migration unchanged"

export DB=verify_entry_points
fresh
before=$(reads)
apply -c 'alter function private.payload_of(text, uuid) rename to payload_of_away' \
  -c "create function private.payload_of(p_kind text, p_subject_id uuid) returns jsonb language sql as 'select null::jsonb'"
out=$(apply < ../apply/${NAME}_apply.sql || true)
echo "$out" | grep -q 'payload_of(text, uuid) is not as the schema snapshot has it' || fail "applied over a changed function: $out"
[ "$(ledger)" = 0 ] || fail 'a refused apply wrote the ledger row'
[ -z "$(value "select to_regclass('public.stop_entry_point')")" ] || fail 'a refused apply left the table'
apply -c 'drop function private.payload_of(text, uuid)' \
  -c 'alter function private.payload_of_away(text, uuid) rename to payload_of'
out=$(apply < ../apply/${NAME}_apply.sql || true)
[ -z "$out" ] || fail "applying: $out"
out=$(apply < ../apply/${NAME}_apply.sql || true)
echo "$out" | grep -q 'already applied. Nothing was changed' || fail "a second apply did not stop: $out"
[ "$(ledger)" = 1 ] || fail "$(ledger) ledger rows for box_bound_and_entry_points"
[ "$(reads)" = "$before" ] || fail 'the publish reads other rows than before'
checked
[ "$(value 'select count(*) from public.stop')" = 2 ] || fail 'the check left rows behind'
bad=$($PSQL -d "$DB" -qAt < anon-functions.sql)
[ -z "$bad" ] || fail "anon may run $bad"
apply < ../migrations/20261022100000_backup_reader.sql
[ "$(value "select has_table_privilege('backup_reader', 'public.stop_entry_point', 'select')")" = t ] \
  || fail 'the backup role cannot read stop_entry_point'
$PSQL -d postgres -qc "drop database $DB" -c 'drop role backup_reader'
echo 'box_bound_and_entry_points: refused over a changed function, applied (a second run stops whole), the publish reads as before, the check passed, the backup reads it'

DB=verify_entry_points_revert
fresh
schema > /tmp/entry-points-before.sql
apply < ../apply/${NAME}_apply.sql
apply -c "update public.stop set bound = 'Northbound' where id = '$ROAD'"
refuses 'a box has a bound'
apply -c "update public.stop set bound = null where id = '$ROAD'" \
  -c "insert into public.stop_entry_point values ('$STATION', 1, 'Both', '$POINT')"
refuses 'a station has entry points'
apply -c 'delete from public.stop_entry_point' \
  -c "insert into public.draft (kind, subject_id, is_new, base_revision, payload) values ('hotspot', '$ROAD', false, 1,
        '{\"version\":1,\"stop\":{\"bound\":\"Northbound\"},\"links\":[]}')"
refuses 'a draft holds a bound or entry points'
apply -c "update public.draft set payload = '{\"version\":1,\"stop\":{\"bound\":null},\"links\":[],\"entry_points\":[]}'"
out=$(apply < ../apply/${NAME}_revert.sql || true)
[ -z "$out" ] || fail "reverting: $out"
out=$(apply < ../apply/${NAME}_revert.sql || true)
[ -z "$out" ] || fail "reverting twice: $out"
schema > /tmp/entry-points-after.sql
diff -q /tmp/entry-points-before.sql /tmp/entry-points-after.sql >/dev/null \
  || { diff /tmp/entry-points-before.sql /tmp/entry-points-after.sql | head -20; fail 'the schema after revert differs'; }
[ "$(ledger)" = 0 ] || fail 'revert left the ledger row'
apply < ../apply/${NAME}_apply.sql
checked
echo 'box_bound_and_entry_points revert: refused over a bound, an entry point and a draft of them, then schema as before (twice), ledger row gone, re-apply passes the check'
