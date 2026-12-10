#!/usr/bin/env bash
# The waitlist's end: stop_waitlist_writes, then drop_waitlist, on databases of their own. Each
# starts from bootstrap.sql with the default the live project still has (everything on a new table
# to service_role), and the waitlist as the live project has it: its paste file applied, and two
# emails on the list.
#   1. stop: apply twice (the second run stops whole); the check's rolled-back part raises nothing,
#      its 5 read-only rows are true, and both emails are still there. Revert twice: service_role
#      adds again. Re-apply passes the check.
#   2. stop refuses with no list, no ledger row, or a function (plpgsql or BEGIN ATOMIC), view or
#      trigger that could still reach the list; a rule on the list itself is dropped.
#   3. drop: refused before stop_waitlist_writes, without 'yes', and as the bare migration file; with
#      'yes' the list goes, stop's revert refuses after it,
#      the check's 2 rows are true, and a second run stops whole. Revert twice makes the table again,
#      empty and closed, and stop's check passes on it.
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/waitlist-end.sh
set -euo pipefail
cd "$(dirname "$0")"
export PSQL=${PSQL:?set PSQL to a psql command for a disposable server}
STOP=20261210120000_stop_waitlist_writes
DROP=20261210120100_drop_waitlist
apply() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
fresh() {
  $PSQL -d postgres -qc "set client_min_messages = warning" -c "drop database if exists $DB" -c "create database $DB"
  sed '/^create role/d;/^grant anon, authenticated/d' bootstrap.sql | apply
  apply -c 'alter default privileges in schema public grant all on tables to service_role'
}
with_list() {
  fresh
  apply < ../apply/20261112120000_waitlist_apply.sql
  apply -c "set role service_role; insert into public.waitlist (email) values ('one@end-verify.invalid'), ('two@end-verify.invalid')"
}
read_only() { # file, expected rows
  local out rows
  out=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -F ' | ' < "../apply/$1" 2>&1) \
    || { echo "FAILED: $1: $(echo "$out" | grep -E 'ERROR|FAILED' | head -3)"; exit 1; }
  rows=$(echo "$out" | grep -E '^[0-9]+ \| ')
  [ "$(echo "$rows" | wc -l)" = "$2" ] || { echo "FAILED: $1 gave $(echo "$rows" | wc -l) rows: $out"; exit 1; }
  ! echo "$rows" | grep -v ' | t$' || { echo "FAILED: $1"; exit 1; }
}
ledger() { $PSQL -d "$DB" -qAt -c "select count(*) from supabase_migrations.schema_migrations where name = '$1'"; }
listed() { $PSQL -d "$DB" -qAt -c "select count(*) from public.waitlist"; }
carries() {
  sed -n "/^-- >>> supabase\/migrations\/$1.sql/,/^-- <<< /p" ../apply/$1_apply.sql | sed '1d;$d' \
    | diff -q - ../migrations/$1.sql >/dev/null \
    || { echo "FAILED: apply/$1_apply.sql does not carry the migration unchanged"; exit 1; }
}
carries $STOP
carries $DROP

export DB=verify_waitlist_end
with_list
out=$(apply < ../apply/${STOP}_apply.sql || true)
[ -z "$out" ] || { echo "FAILED: applying stop: $out"; exit 1; }
out=$(apply < ../apply/${STOP}_apply.sql || true)
echo "$out" | grep -q 'already applied. Nothing was changed' || { echo "FAILED: a second stop did not stop: $out"; exit 1; }
[ "$(ledger stop_waitlist_writes)" = 1 ] || { echo 'FAILED: stop ledger rows'; exit 1; }
read_only ${STOP}_check.sql 6
[ "$(listed)" = 2 ] || { echo "FAILED: $(listed) emails after stop"; exit 1; }
apply < ../apply/${STOP}_revert.sql
apply < ../apply/${STOP}_revert.sql
[ "$(ledger stop_waitlist_writes)" = 0 ] || { echo 'FAILED: revert left the ledger row'; exit 1; }
out=$(apply -c "set role service_role; insert into public.waitlist (email) values ('three@end-verify.invalid')" || true)
[ -z "$out" ] || { echo "FAILED: after revert service_role cannot add: $out"; exit 1; }
apply < ../apply/${STOP}_apply.sql
read_only ${STOP}_check.sql 6
[ "$(listed)" = 3 ] || { echo "FAILED: $(listed) emails after re-apply"; exit 1; }
echo 'stop_waitlist_writes: applied (a second run stops whole), every write refused, emails kept; revert twice reopens it; re-apply passes'

DB=verify_waitlist_end_refusals
fresh
out=$(apply < ../apply/${STOP}_apply.sql || true)
echo "$out" | grep -q 'there is no public.waitlist' || { echo "FAILED: stop ran with no list: $out"; exit 1; }
with_list
apply -c "create function public.add_to_list(e text) returns void language sql as \$\$ insert into public.waitlist (email) values (e) \$\$"
out=$(apply < ../apply/${STOP}_apply.sql || true)
echo "$out" | grep -q 'these functions name the list: add_to_list(text)' || { echo "FAILED: stop ran over a writing function: $out"; exit 1; }
[ "$(ledger stop_waitlist_writes)" = 0 ] || { echo 'FAILED: a refused stop wrote the ledger'; exit 1; }
with_list
apply -c "create function public.join_list(e text) returns void language sql security definer begin atomic insert into public.waitlist (email) values (e); end"
out=$(apply < ../apply/${STOP}_apply.sql || true)
echo "$out" | grep -q 'these functions name the list: join_list(text)' || { echo "FAILED: stop ran over a BEGIN ATOMIC function: $out"; exit 1; }
with_list
apply -c "create view public.waitlist_v as select * from public.waitlist"
out=$(apply < ../apply/${STOP}_apply.sql || true)
echo "$out" | grep -q 'these views or rules use the list: waitlist_v' || { echo "FAILED: stop ran over a view: $out"; exit 1; }
with_list
apply -c "create function public.noop() returns trigger language plpgsql as \$\$ begin return new; end \$\$" \
  -c "create trigger t before insert on public.waitlist for each row execute function public.noop()"
out=$(apply < ../apply/${STOP}_apply.sql || true)
echo "$out" | grep -q 'the list has a trigger' || { echo "FAILED: stop ran over a trigger: $out"; exit 1; }
with_list
apply -c "delete from supabase_migrations.schema_migrations where name = 'waitlist'"
out=$(apply < ../apply/${STOP}_apply.sql || true)
echo "$out" | grep -q 'the waitlist migration is not in the ledger' || { echo "FAILED: stop ran with no ledger row: $out"; exit 1; }
with_list
apply -c "create policy open_read on public.waitlist for select to anon using (true)"
apply < ../apply/${STOP}_apply.sql
read_only ${STOP}_check.sql 6
echo 'stop_waitlist_writes: refused with no list, no ledger row, a function (plpgsql or BEGIN ATOMIC), a view or a trigger on it, changing nothing; a rule on the list is dropped'

DB=verify_waitlist_end_drop
with_list
yes_file=$(mktemp)
trap 'rm -f "$yes_file"' EXIT
sed "s/'para.waitlist_announced', 'no'/'para.waitlist_announced', 'yes'/" ../apply/${DROP}_apply.sql > "$yes_file"
grep -q "'para.waitlist_announced', 'yes'" "$yes_file" || { echo 'FAILED: no announcement line to change'; exit 1; }
out=$(apply < "$yes_file" || true)
echo "$out" | grep -q 'stop_waitlist_writes is not applied' || { echo "FAILED: drop ran before stop: $out"; exit 1; }
apply < ../apply/${STOP}_apply.sql
out=$(apply < ../apply/${DROP}_apply.sql || true)
echo "$out" | grep -q 'run only after the announcement' || { echo "FAILED: drop ran without yes: $out"; exit 1; }
[ "$(listed)" = 2 ] || { echo 'FAILED: a refused drop changed the list'; exit 1; }
out=$(apply -1 < ../migrations/${DROP}.sql || true)
echo "$out" | grep -q 'run only after the announcement' || { echo "FAILED: the bare migration ran: $out"; exit 1; }
out=$(apply < "$yes_file" || true)
[ -z "$out" ] || { echo "FAILED: applying drop: $out"; exit 1; }
read_only ${DROP}_check.sql 2
out=$(apply < "$yes_file" || true)
echo "$out" | grep -q 'already applied. Nothing was changed' || { echo "FAILED: a second drop did not stop: $out"; exit 1; }
out=$(apply < ../apply/${STOP}_revert.sql || true)
echo "$out" | grep -q 'drop_waitlist is applied' || { echo "FAILED: stop revert ran after the drop: $out"; exit 1; }
apply < ../apply/${DROP}_revert.sql
apply < ../apply/${DROP}_revert.sql
[ "$(ledger drop_waitlist)/$(listed)" = 0/0 ] || { echo 'FAILED: drop revert'; exit 1; }
read_only ${STOP}_check.sql 6
echo "drop_waitlist: refused before stop and without 'yes'; with it the list goes (a second run stops whole); revert twice makes it again, empty and closed"
