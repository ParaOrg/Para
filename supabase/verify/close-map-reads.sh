#!/usr/bin/env bash
# The publish_reader and close_map_reads migrations, on databases of their own, each built as live
# had it before them (ledger.sh), and a small map.
# On the first: close_map_reads refuses, changing nothing, without publish_reader, without the
# owner's yes, over a policy the undo would not put back, over a publish_reader that reads fewer
# rows than the publish does, and while a table is busy. publish_reader, applied, changes no grant,
# policy or read of anyone else's; its check passes; the login may read exactly the columns the
# publisher asks for, over a real sign-in, and the publisher's own SQL gives it the rows it gives
# the publishable key. Then close_map_reads is applied, its check passes, and the publisher's rows,
# the editor's and the backup's are what they were.
# On the second: the undo of publish_reader refuses while close_map_reads is applied; each undo runs
# twice, last first, and the schema is the one neither migration touched; re-applying passes.
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/close-map-reads.sh
set -euo pipefail
cd "$(dirname "$0")"
export PSQL=${PSQL:?set PSQL to a psql command for a disposable server}
PG_DUMP=${PG_DUMP:-${PSQL/psql/pg_dump}}
READER=20261224090000_publish_reader
CLOSE=20261224090100_close_map_reads
apply() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
source ./ledger.sh
EDITOR=7e7e7e94-0000-0000-0000-0000000000e1
fail() { echo "FAILED: $*"; exit 1; }
value() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -c "$1"; }
# The dump, its grants sorted: a grant taken and given back is listed later, and means the same.
schema() {
  local dump
  dump=$($PG_DUMP -d "$DB" --schema-only | grep -Ev '^.(un)?restrict ')
  grep -v '^GRANT ' <<< "$dump"
  grep '^GRANT ' <<< "$dump" | sort
}
ledger() { value "select count(*) from supabase_migrations.schema_migrations where name = '$1'"; }
# The publisher's rows, by its own SQL, as a role.
publisher() { { echo "set role $1;"; node publish-reader.mjs reads; } | $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt; }
# Every row and column of the six tables, as the editor.
editor() {
  $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -c 'set role authenticated' -c "set request.jwt.claim.sub = '$EDITOR'" \
    -c 'select to_json(t) from public.route t order by id' -c 'select to_json(t) from public.route_variant t order by id' \
    -c 'select to_json(t) from public.stop t order by id' -c 'select to_json(t) from public.route_stop t order by route_variant_id, stop_sequence' \
    -c 'select to_json(t) from public.stop_entry_point t order by stop_id, position' \
    -c 'select to_json(t) from public.takedown t order by subject_id, taken_down_at'
}
# What anyone but publish_reader may do: every grant and every policy that does not name it.
others() {
  value "select n.nspname, c.relname, x.grantee::regrole, x.privilege_type from pg_class c
      join pg_namespace n on n.oid = c.relnamespace cross join aclexplode(c.relacl) x
      where n.nspname in ('public', 'private') and x.grantee::regrole::text <> 'publish_reader'
    union all select 'public', c.relname || '.' || a.attname, x.grantee::regrole, x.privilege_type
      from pg_attribute a join pg_class c on c.oid = a.attrelid cross join aclexplode(a.attacl) x
      where c.relnamespace = 'public'::regnamespace and x.grantee::regrole::text <> 'publish_reader' order by 1, 2, 3, 4"
  value "select * from pg_policies where roles <> '{publish_reader}' order by tablename, policyname"
}
# Both databases, as a run that stopped halfway leaves them: a role goes only once neither names it.
drop_db() {
  $PSQL -d postgres -qc 'set client_min_messages = warning' -c 'drop database if exists verify_close_map_reads' \
    -c 'drop database if exists verify_close_map_reads_revert'
}
drop_role() { $PSQL -d postgres -qc 'set client_min_messages = warning' -c "drop role if exists $1"; }
fresh() {
  drop_db
  drop_role publish_reader
  $PSQL -d postgres -qc "create database $DB"
  # A server run.sh has already used has the roles bootstrap.sql would make.
  if [ "$($PSQL -d postgres -qAtc "select count(*) from pg_roles where rolname = 'service_role'")" = 1 ]; then
    sed '/^create role/d;/^grant anon, authenticated/d' bootstrap.sql | apply
  else
    apply < bootstrap.sql
  fi
  apply_ledger "$READER"
  # An approved route between two terminals past a station, and a route and a hotspot taken down.
  apply <<SQL
create function pg_temp.id(n text) returns uuid language sql as \$\$ select ('7e7e7e94-0000-0000-0000-0000000000' || n)::uuid \$\$;
insert into auth.users (id, is_anonymous) values ('$EDITOR', false);
insert into private.editor (user_id) values ('$EDITOR');
insert into public.stop (id, owner_id, name, kind, line, point) values
  (pg_temp.id('a1'), '$EDITOR', 'Verify T1', 'terminal', null, '{"type":"Point","coordinates":[121.25,14.6]}'),
  (pg_temp.id('a2'), '$EDITOR', 'Verify T2', 'terminal', null, '{"type":"Point","coordinates":[121.27,14.6]}'),
  (pg_temp.id('a3'), '$EDITOR', 'Verify station', 'hintuan', 'LRT-1', '{"type":"Point","coordinates":[121.26,14.6]}'),
  (pg_temp.id('a4'), '$EDITOR', 'Verify gone', 'hintuan', null, '{"type":"Point","coordinates":[121.26,14.7]}');
insert into public.stop_entry_point (stop_id, position, bound, point) values
  (pg_temp.id('a3'), 1, 'Both', '{"type":"Point","coordinates":[121.26,14.6]}');
insert into public.route (id, owner_id, signboard, via, head_stop_id, tail_stop_id) values
  (pg_temp.id('b1'), '$EDITOR', 'Verify 1', null, pg_temp.id('a1'), pg_temp.id('a2')),
  (pg_temp.id('b2'), '$EDITOR', 'Verify 2', 'Verify', pg_temp.id('a1'), pg_temp.id('a2'));
insert into public.route_variant (id, route_id, owner_id, reversed, shape) values
  (pg_temp.id('c1'), pg_temp.id('b1'), '$EDITOR', false, '{"type":"LineString","coordinates":[[121.25,14.6],[121.27,14.6]]}'),
  (pg_temp.id('c2'), pg_temp.id('b2'), '$EDITOR', false, '{"type":"LineString","coordinates":[[121.25,14.6],[121.27,14.6]]}');
insert into public.route_stop (route_variant_id, stop_id, stop_sequence) values
  (pg_temp.id('c1'), pg_temp.id('a1'), 0), (pg_temp.id('c1'), pg_temp.id('a3'), 1), (pg_temp.id('c1'), pg_temp.id('a4'), 2),
  (pg_temp.id('c2'), pg_temp.id('a1'), 0);
update public.route set status = 'taken_down' where id = pg_temp.id('b2');
update public.stop set status = 'taken_down' where id = pg_temp.id('a4');
SQL
}
# A check: part one rolled back with no error, part two $2 rows, every one t.
checked() {
  local out rows
  out=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -F ' | ' < "../apply/${1}_check.sql" 2>&1) \
    || fail "$1 check: $(echo "$out" | grep -E 'ERROR|FAILED' | head -3)"
  rows=$(echo "$out" | grep -E '^[0-9]+ \| ')
  [ "$(echo "$rows" | wc -l)" = "$2" ] || fail "$1 check gave $(echo "$rows" | wc -l) rows: $out"
  ! echo "$rows" | grep -v ' | t$' || fail "$1 check"
}
# The close, with the line the owner changes changed.
close() { sed "/set_config('para.published_as_publish_reader'/s/'no'/'yes'/" "../apply/${CLOSE}_apply.sql" | apply; }
# The close refuses, saying $1, and leaves everyone's rights and the ledger alone.
refuses() {
  local out before
  before=$(others)
  out=$(${2:-close} || true)
  echo "$out" | grep -q "$1" || fail "close_map_reads ran where it should say '$1': $out"
  [ "$(others)" = "$before" ] || fail "a close refused for '$1' changed a right"
  [ "$(ledger close_map_reads)" = 0 ] || fail "a close refused for '$1' wrote the ledger row"
}
quiet() { [ -z "$2" ] || fail "$1: $2"; }

for name in "$READER" "$CLOSE"; do
  sed -n "/^-- >>> supabase\/migrations\/${name}.sql/,/^-- <<< /p" "../apply/${name}_apply.sql" | sed '1d;$d' \
    | diff -q - "../migrations/${name}.sql" >/dev/null || fail "apply/${name}_apply.sql does not carry the migration unchanged"
done
grep -q "set_config('para.published_as_publish_reader', 'no', true)" "../apply/${CLOSE}_apply.sql" \
  || fail "the repo's copy of the close does not say no"

export DB=verify_close_map_reads
fresh
refuses 'publish_reader is not applied'
before=$(others)
as_anon=$(publisher anon)
as_editor=$(editor)
[ "$(echo "$as_anon" | wc -l)" = 9 ] || fail "the made-up map gives the publisher other rows: $as_anon"
quiet 'applying publish_reader' "$(apply < "../apply/${READER}_apply.sql" || true)"
out=$(apply < "../apply/${READER}_apply.sql" || true)
echo "$out" | grep -q 'already applied. Nothing was changed' || fail "a second publish_reader did not stop: $out"
[ "$(others)" = "$before" ] || fail 'publish_reader changed what someone else may do'
[ "$(publisher anon)" = "$as_anon" ] || fail 'publish_reader changed what the publishable key reads'
[ "$(editor)" = "$as_editor" ] || fail 'publish_reader changed what an editor reads'
checked "$READER" 5
[ "$(publisher publish_reader)" = "$as_anon" ] || fail 'the publisher reads other rows as publish_reader than as anon'
{ echo 'set role publish_reader;'; node publish-reader.mjs rights-sql; } | $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt \
  | node publish-reader.mjs rights || fail "publish_reader's columns are not the publisher's"
[ "$(value "select rolpassword is null from pg_authid where rolname = 'publish_reader'")" = t ] || fail 'the migration set a password'

unconfirmed() { apply < "../apply/${CLOSE}_apply.sql"; }
refuses "with 'no' changed to 'yes'" unconfirmed
apply -c 'alter policy stop_read_approved on public.stop using (true)'
refuses 'not as the undo would put it back: stop_read_approved'
apply -c "alter policy stop_read_approved on public.stop using (status = 'approved')" \
  -c "alter policy publish_reader_read on public.stop using (status = 'approved' and kind = 'terminal')"
refuses 'publish_reader reads other rows than the publish does now'
apply -c "alter policy publish_reader_read on public.stop using (status = 'approved')"
echo 'begin; lock table public.stop in access share mode; select pg_sleep(9); commit;' \
  | $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q -o /dev/null &
busy=$!
sleep 1
refuses 'canceling statement due to lock timeout'
wait $busy
echo 'publish_reader: applied (a second run stops whole), nobody else gained or lost a thing, its check passed, the publisher reads the same rows through it'

quiet 'applying close_map_reads' "$(close || true)"
out=$(close || true)
echo "$out" | grep -q 'already applied. Nothing was changed' || fail "a second close_map_reads did not stop: $out"
[ "$(ledger close_map_reads)" = 1 ] || fail 'close_map_reads has no ledger row'
[ "$(value "select count(*) from pg_auth_members where roleid = 'publish_reader'::regrole and set_option and member <> 10")" = 0 ] \
  || fail 'the apply left someone able to act as publish_reader'
checked "$CLOSE" 6
[ "$(publisher publish_reader)" = "$as_anon" ] || fail 'publish_reader reads other rows after the close'
[ "$(editor)" = "$as_editor" ] || fail 'an editor reads other rows after the close'
out=$(publisher anon 2>&1 || true)
echo "$out" | grep -q 'permission denied for table route_variant' || fail "the publishable key still reads the map: $out"
[ "$(value 'select count(*) from public.stop')" = 4 ] || fail 'a check left rows behind'
bad=$(value "$(cat anon-functions.sql)")
[ -z "$bad" ] || fail "anon may run $bad"
apply -o /dev/null < ../migrations/20261022100000_backup_reader.sql
[ "$(value 'set role backup_reader; select count(*) from public.stop; select count(*) from public.route' | tr '\n' ' ')" = '4 2 ' ] \
  || fail 'the backup reads other rows after the close'
drop_db
drop_role publish_reader
drop_role backup_reader
echo 'close_map_reads: refused without publish_reader, the yes, the policies its undo restores, the same rows and a free table; applied (a second run stops whole); anon refused, a non-editor reads nothing, the publisher, editors and backup read as before'

DB=verify_close_map_reads_revert
fresh
schema > /tmp/close-map-reads-before.sql
apply < "../apply/${READER}_apply.sql"
schema > /tmp/close-map-reads-reader.sql
quiet 'applying close_map_reads' "$(close || true)"
out=$(apply < "../apply/${READER}_revert.sql" || true)
echo "$out" | grep -q 'Undo it first. Nothing was changed' || fail "publish_reader was undone under close_map_reads: $out"
[ "$(ledger publish_reader)" = 1 ] || fail 'a refused undo removed the ledger row'
for run in once twice; do quiet "undoing close_map_reads $run" "$(apply < "../apply/${CLOSE}_revert.sql" || true)"; done
schema > /tmp/close-map-reads-after.sql
diff /tmp/close-map-reads-reader.sql /tmp/close-map-reads-after.sql || fail 'the schema after undoing close_map_reads differs'
[ "$(ledger close_map_reads)" = 0 ] || fail 'the undo left the ledger row'
[ "$(publisher anon | wc -l)" = 9 ] || fail 'the publishable key does not read the map again'
close
checked "$CLOSE" 6
apply < "../apply/${CLOSE}_revert.sql"
for run in once twice; do quiet "undoing publish_reader $run" "$(apply < "../apply/${READER}_revert.sql" || true)"; done
schema > /tmp/close-map-reads-after.sql
diff /tmp/close-map-reads-before.sql /tmp/close-map-reads-after.sql || fail 'the schema after both undos differs'
[ "$(ledger publish_reader)" = 0 ] || fail 'the undo left the ledger row'
[ "$(value "select count(*) from pg_roles where rolname = 'publish_reader'")" = 0 ] || fail 'the undo left the role'
apply < "../apply/${READER}_apply.sql"
checked "$READER" 5
drop_db
drop_role publish_reader
echo 'publish_reader and close_map_reads undo: refused out of order, then schema as before each (twice), ledger rows gone, re-apply passes the checks'
