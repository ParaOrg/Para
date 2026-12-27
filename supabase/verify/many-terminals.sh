#!/usr/bin/env bash
# The many_terminals_per_place migration on databases of its own, each built as live had it before
# it: ledger.sh's applied migrations up to this one, in the ledger's order, each through its paste
# file where it has one. Not the whole list, which now holds this one too. On the first: before it,
# a second approved terminal at a place is refused; the apply refuses, changing nothing, while the
# index is missing; then it runs twice (the second must stop and change nothing), a second
# terminal at the place is let in, and the check's rolled-back part raises nothing and its 6
# read-only rows are all true. On the second: apply, two terminals at one place; the revert
# refuses, naming the place and changing nothing; with one gone it runs twice, the schema equals
# one the migration never touched, a second terminal is refused again (and refusal() names it
# terminal_place_taken), and re-applying passes the check.
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/many-terminals.sh
set -euo pipefail
cd "$(dirname "$0")"
export PSQL=${PSQL:?set PSQL to a psql command for a disposable server}
PG_DUMP=${PG_DUMP:-${PSQL/psql/pg_dump}}
NAME=20261215090000_many_terminals_per_place
apply() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
source ./ledger.sh
OWNER=7e7e7e85-0000-0000-0000-0000000000f1
T1=7e7e7e85-0000-0000-0000-0000000000f2
T2=7e7e7e85-0000-0000-0000-0000000000f3
fresh() {
  $PSQL -d postgres -qc "set client_min_messages = warning" -c "drop database if exists $DB" -c "create database $DB"
  # A server run.sh has already used has the roles bootstrap.sql would make.
  if [ "$($PSQL -d postgres -qAtc "select count(*) from pg_roles where rolname = 'service_role'")" = 1 ]; then
    sed '/^create role/d;/^grant anon, authenticated/d' bootstrap.sql | apply
  else
    apply < bootstrap.sql
  fi
  apply_ledger "$NAME"
  apply -c "insert into auth.users (id, is_anonymous) values ('$OWNER', false)"
}
# The check: part one rolled back with no error, part two 6 rows, every one t.
checked() {
  local out rows
  out=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -F ' | ' < ../apply/${NAME}_check.sql 2>&1) \
    || { echo "FAILED: the check: $(echo "$out" | grep -E 'ERROR' | head -3)"; exit 1; }
  rows=$(echo "$out" | grep -E '^[0-9]+ \| ')
  [ "$(echo "$rows" | wc -l)" = 6 ] || { echo "FAILED: the check gave $(echo "$rows" | wc -l) rows: $out"; exit 1; }
  ! echo "$rows" | grep -v ' | t$' || { echo 'FAILED: the check'; exit 1; }
}
ledger() { $PSQL -d "$DB" -qAt -c "select count(*) from supabase_migrations.schema_migrations where name = 'many_terminals_per_place'"; }
# One statement in its own transaction, as postgres: prints ok, or the error's first line.
try() { $PSQL -d "$DB" -qAt -c "$1" >/dev/null 2>/tmp/many-terminals-err && echo ok || head -1 /tmp/many-terminals-err; }
# An approved terminal at the place "Verify place".
terminal() {
  echo "insert into public.stop (id, owner_id, name, informal, kind, point) values ('$1', '$OWNER', '$2', 'Verify place', 'terminal', '{\"type\":\"Point\",\"coordinates\":[121.4,14.6]}')"
}
at_place() {
  $PSQL -d "$DB" -qAt -c "select count(*) from public.stop where kind = 'terminal' and status = 'approved' and informal = 'Verify place'"
}
code_of() { $PSQL -d "$DB" -qAt -c "select private.refusal('$1') ->> 'code'"; }
schema() { $PG_DUMP -d "$DB" --schema-only | grep -Ev '^.(un)?restrict '; }

sed -n "/^-- >>> supabase\/migrations\/${NAME}.sql/,/^-- <<< /p" ../apply/${NAME}_apply.sql | sed '1d;$d' \
  | diff -q - ../migrations/${NAME}.sql >/dev/null \
  || { echo "FAILED: apply/${NAME}_apply.sql does not carry the migration unchanged"; exit 1; }

export DB=verify_many_terminals
fresh
[ "$(try "$(terminal $T1 'Verify T1')")" = ok ] || { echo 'FAILED: the first terminal at the place'; exit 1; }
try "$(terminal $T2 'Verify T2')" | grep -q 'stop_terminal_place_unique' \
  || { echo 'FAILED: a second terminal at the place was let in before the migration'; exit 1; }
[ "$(code_of stop_terminal_place_unique)" = terminal_place_taken ] || { echo 'FAILED: refusal() before'; exit 1; }
apply -c 'alter index public.stop_terminal_place_unique rename to stop_terminal_place_away'
out=$(apply < ../apply/${NAME}_apply.sql || true)
echo "$out" | grep -q 'has no unique index stop_terminal_place_unique' || { echo "FAILED: applied with no index: $out"; exit 1; }
[ "$(ledger)" = 0 ] || { echo 'FAILED: a refused apply wrote the ledger row'; exit 1; }
apply -c 'alter index public.stop_terminal_place_away rename to stop_terminal_place_unique'
out=$(apply < ../apply/${NAME}_apply.sql || true)
[ -z "$out" ] || { echo "FAILED: applying: $out"; exit 1; }
out=$(apply < ../apply/${NAME}_apply.sql || true)
echo "$out" | grep -q 'already applied. Nothing was changed' || { echo "FAILED: a second apply did not stop: $out"; exit 1; }
[ "$(ledger)" = 1 ] || { echo "FAILED: $(ledger) ledger rows for many_terminals_per_place"; exit 1; }
checked
[ "$(try "$(terminal $T2 'Verify T2')")" = ok ] || { echo 'FAILED: a second terminal at the place was refused after the migration'; exit 1; }
[ "$(at_place)" = 2 ] || { echo "FAILED: $(at_place) terminals at the place"; exit 1; }
[ "$(code_of stop_terminal_place_unique)" = refused ] || { echo 'FAILED: refusal() after'; exit 1; }
checked
echo 'many_terminals_per_place: refused before and without its index, applied (a second run stops whole), two terminals at one place, the check passed'

DB=verify_many_terminals_revert
fresh
schema > /tmp/many-terminals-before.sql
apply < ../apply/${NAME}_apply.sql
apply -c "$(terminal $T1 'Verify T1')" -c "$(terminal $T2 'Verify T2')"
out=$(apply < ../apply/${NAME}_revert.sql || true)
echo "$out" | grep -q 'share a place: verify place (Verify T1, Verify T2). Nothing was changed' \
  || { echo "FAILED: revert ran over two terminals at one place: $out"; exit 1; }
[ "$(ledger)" = 1 ] || { echo 'FAILED: a refused revert removed the ledger row'; exit 1; }
[ "$(code_of stop_terminal_place_unique)" = refused ] || { echo 'FAILED: a refused revert changed refusal()'; exit 1; }
apply -c "delete from public.stop where id = '$T2'"
apply < ../apply/${NAME}_revert.sql
apply < ../apply/${NAME}_revert.sql
schema > /tmp/many-terminals-after.sql
diff -q /tmp/many-terminals-before.sql /tmp/many-terminals-after.sql >/dev/null \
  || { echo 'FAILED: the schema after revert differs'; diff /tmp/many-terminals-before.sql /tmp/many-terminals-after.sql | head -20; exit 1; }
[ "$(ledger)" = 0 ] || { echo 'FAILED: revert left the ledger row'; exit 1; }
[ "$(code_of stop_terminal_place_unique)" = terminal_place_taken ] || { echo 'FAILED: refusal() after revert'; exit 1; }
try "$(terminal $T2 'Verify T2')" | grep -q 'stop_terminal_place_unique' \
  || { echo 'FAILED: a second terminal at the place was let in after revert'; exit 1; }
apply < ../apply/${NAME}_apply.sql
checked
echo 'many_terminals_per_place revert: refused over two terminals at one place, then schema as before (twice), ledger row gone, re-apply passes the check'
