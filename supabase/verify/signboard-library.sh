#!/usr/bin/env bash
# The signboard_library migration, and the paste file that brings the old signboards into it, on
# databases of their own, each built as live has it (ledger.sh). On the first: the apply runs twice
# (the second must stop and change nothing), the check's rolled-back part raises nothing and its 7
# read-only rows are all true, anon runs nothing new, publish_reader reads nothing of it and the
# backup role everything, two editors sending one picture at the same moment leave one signboard,
# and the old signboards come in twice with the same result, no route touched, an editor's changes
# kept, its check true of both. Each check gives one result. On the second: each undo refuses while it
# would lose an editor's work, then runs twice and leaves the schema as one the migration never
# touched, and re-applying passes the check.
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/signboard-library.sh
set -euo pipefail
cd "$(dirname "$0")"
export PSQL=${PSQL:?set PSQL to a psql command for a disposable server}
PG_DUMP=${PG_DUMP:-${PSQL/psql/pg_dump}}
NAME=20261224100000_signboard_library
OLD=20261224110000_old_signboards
apply() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
source ./ledger.sh
EDITOR_1=7e7e7ea2-0000-0000-0000-0000000000e1
ROUTE=7e7e7ea2-0000-0000-0000-0000000000a1
fail() { echo "FAILED: $*"; exit 1; }
value() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -c "$1"; }
ledger() { value "select count(*) from supabase_migrations.schema_migrations where name = 'signboard_library'"; }
schema() { $PG_DUMP -d "$DB" --schema-only | grep -Ev '^.(un)?restrict '; }
library() {
  value "select s.name, s.file_name, s.fingerprint, s.other_file_names, s.made_by, s.taken_out_at,
           (select array_agg(l.stop_id order by l.stop_id) from public.signboard_stop l where l.signboard_id = s.id)
         from public.signboard s order by s.fingerprint"
}
routes() { value "select md5(string_agg(r::text || v::text, '|' order by v.id)) from public.route r join public.route_variant v on v.route_id = r.id"; }
refuses() {
  local out
  out=$(apply < "../apply/$1_revert.sql" || true)
  [[ $out == *"$2"* ]] || fail "$1_revert.sql ran, or said something else: $out"
}
# Live's hotspots that the old signboards name, but for the last: one that is gone is left out.
fresh() {
  $PSQL -d postgres -qc "set client_min_messages = warning" -c "drop database if exists $DB" -c "create database $DB"
  # The role the platform gives a project, which the sign-up hook in the ledger asks for. run.sh has
  # it from signup-hook.sh by now; a server of this script's own has not.
  $PSQL -d postgres -qAtc "select 1 from pg_roles where rolname = 'supabase_auth_admin'" | grep -q 1 \
    || $PSQL -d postgres -qc "create role supabase_auth_admin nologin"
  # A server run.sh has already used has the roles bootstrap.sql would make.
  if [ "$($PSQL -d postgres -qAtc "select count(*) from pg_roles where rolname = 'service_role'")" = 1 ]; then
    sed '/^create role/d;/^grant anon, authenticated/d' bootstrap.sql | apply
  else
    apply < bootstrap.sql
  fi
  apply_ledger
  apply -c "insert into auth.users (id, is_anonymous) values ('$EDITOR_1', false)" \
    -c "insert into private.editor (user_id) values ('$EDITOR_1')"
  sed -n "s/^  ('[0-9a-f]\{8\}', '\([0-9a-f-]\{36\}\)').*/\1/p" ../apply/${OLD}_apply.sql | sort -u | sed '$d' \
    | sed "s/.*/insert into public.stop (id, owner_id, name, kind, point, area) values ('&', '$EDITOR_1', '&', 'hintuan', '{\"type\":\"Point\",\"coordinates\":[121.4,14.6]}', '{\"type\":\"Polygon\",\"coordinates\":[[[121.39,14.59],[121.41,14.59],[121.41,14.61],[121.39,14.61],[121.39,14.59]]]}');/" \
    | apply
  apply -c "insert into public.route (id, owner_id, signboard, head_stop_id, tail_stop_id)
        select '$ROUTE', '$EDITOR_1', 'Verify', min(id::text)::uuid, max(id::text)::uuid from public.stop" \
    -c "insert into public.route_variant (route_id, owner_id, direction_name, origin_terminal, destination_terminal, shape, confidence, reversed, signboards)
        values ('$ROUTE', '$EDITOR_1', 'Verify', 'A', 'B', '{\"type\":\"LineString\",\"coordinates\":[[121.4,14.6],[121.41,14.61]]}', 'verified', false,
                array['bd95bb42-67d4-4787-9e77-c86a36693535.svg'])"
}
# The check: part one rolled back with no error, part two 7 rows, every one t.
checked() {
  local out rows
  out=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -F ' | ' < ../apply/${NAME}_check.sql 2>&1) \
    || fail "the check: $(echo "$out" | grep -E 'ERROR|FAILED' | head -3)"
  rows=$(echo "$out" | grep -E '^[0-9]+ \| ')
  [ "$(echo "$rows" | wc -l)" = 7 ] || fail "the check gave $(echo "$rows" | wc -l) rows: $out"
  ! echo "$rows" | grep -v ' | t$' || fail 'the check'
}

# The old signboards' check: 4 checks and the 23 pictures, every one t.
old_checked() {
  local rows
  rows=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -F ' | ' < ../apply/${OLD}_check.sql)
  [ "$(echo "$rows" | wc -l)" = 27 ] || fail "the old signboards' check gave $(echo "$rows" | wc -l) rows: $rows"
  ! echo "$rows" | grep -vE '^[0-9]+ \| [^|]+ \| t \|' || fail "the old signboards' check, $1"
}
# The SQL editor may show the last result alone: a check gives one.
one_result() {
  local sets
  sets=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -q -P footer=on < "../apply/$1_check.sql" 2>/dev/null | grep -cE '^\([0-9]+ rows?\)$')
  [ "$sets" = 1 ] || fail "$1_check.sql gives $sets results, not one"
}

sed -n "/^-- >>> supabase\/migrations\/${NAME}.sql/,/^-- <<< /p" ../apply/${NAME}_apply.sql | sed '1d;$d' \
  | diff -q - ../migrations/${NAME}.sql >/dev/null \
  || fail "apply/${NAME}_apply.sql does not carry the migration unchanged"

export DB=verify_signboard_library
fresh
out=$(apply < ../apply/${OLD}_apply.sql || true)
[[ $out == *'the library is not there'* ]] || fail "the old signboards came in without the library: $out"
before=$(routes)
out=$(apply < ../apply/${NAME}_apply.sql || true)
[ -z "$out" ] || fail "applying: $out"
out=$(apply < ../apply/${NAME}_apply.sql || true)
[[ $out == *'already applied. Nothing was changed'* ]] || fail "a second apply did not stop: $out"
[ "$(ledger)" = 1 ] || fail "$(ledger) ledger rows for signboard_library"
checked
[ "$(value 'select count(*) from public.signboard')" = 0 ] || fail 'the check left rows behind'
bad=$($PSQL -d "$DB" -qAt < anon-functions.sql)
[ -z "$bad" ] || fail "anon may run $bad"

# Two editors send one picture at the same moment: the second waits, and is refused.
save() {
  $PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -c begin -c 'set local role authenticated' \
    -c "set local request.jwt.claim.sub = '$EDITOR_1'" \
    -c "select 'saved' where public.save_signboard('Race', '{}', '{}', null, '$1', repeat('a', 64)) is not null" \
    -c "select pg_sleep($2)" -c commit 2>&1 || true
}
save 7e7e7ea2-0000-0000-0000-0000000000b1.svg 2 > /tmp/signboard-race-1 &
racing=$!
sleep 1
save 7e7e7ea2-0000-0000-0000-0000000000b2.svg 0 > /tmp/signboard-race-2
wait $racing
grep -q saved /tmp/signboard-race-1 && grep -q 'duplicate key' /tmp/signboard-race-2 \
  || fail "two of one picture: $(cat /tmp/signboard-race-1 /tmp/signboard-race-2)"
[ "$(value 'select count(*) from public.signboard')" = 1 ] || fail 'the same picture is there twice'
apply -c 'delete from public.signboard'

# The old signboards: 23 pictures, 39 files, a hotspot that is gone left out, twice the same.
planned=$(grep -c "^  ('[0-9a-f]\{8\}', '" ../apply/${OLD}_apply.sql)
out=$(apply < ../apply/${OLD}_apply.sql || true)
[ -z "$out" ] || fail "bringing in the old signboards: $out"
[ "$(value 'select count(*), sum(cardinality(file_name || other_file_names)) from public.signboard')" = '23|39' ] \
  || fail 'not 23 signboards with 39 files'
linked=$(value 'select count(*) from public.signboard_stop')
[ "$linked" -gt 0 ] && [ "$linked" -lt "$planned" ] || fail "$linked of $planned hotspots, one of them gone"
[ "$(routes)" = "$before" ] || fail 'a route changed'
first=$(library)
apply < ../apply/${OLD}_apply.sql
[ "$(library)" = "$first" ] || fail 'a second run changed the library'
old_checked 'as they came in'
one_result $NAME
one_result $OLD

# An editor's changes to one, and a picture an editor had already added, are kept.
apply -c "update public.signboard set name = 'Centris QC', taken_out_at = now() where name = 'Centris'" \
  -c "delete from public.signboard_stop where signboard_id = (select id from public.signboard where name = 'GMA MRT Timog')" \
  -c "delete from public.signboard where name = 'Maligaya Daan'" \
  -c "insert into public.signboard (name, file_name, fingerprint, made_by)
      select 'Maligaya, ours', '7e7e7ea2-0000-0000-0000-0000000000b3.svg', '$(sed -n "/'Maligaya Daan',/{n;s/[^0-9a-f]//gp;}" ../apply/${OLD}_apply.sql)', '$EDITOR_1'"
apply < ../apply/${OLD}_apply.sql
[ "$(value "select count(*) from public.signboard where name = 'Centris QC' and taken_out_at is not null")" = 1 ] \
  || fail "an editor's name was changed back"
[ "$(value "select count(*) from public.signboard s join public.signboard_stop l on l.signboard_id = s.id where s.name = 'GMA MRT Timog'")" = 0 ] \
  || fail "a hotspot an editor removed came back"
[ "$(value "select cardinality(other_file_names) from public.signboard where name = 'Maligaya, ours'")" = 3 ] \
  || fail "an editor's own signboard did not gain the old files of its picture"
[ "$(value 'select count(*) from public.signboard')" = 23 ] || fail 'a run over changes added a signboard'
old_checked 'one of them an editor added before'
apply -c "update public.signboard set other_file_names = '{}' where name = 'Maligaya, ours'"
missing=$($PSQL -d "$DB" -qAt -F ' | ' < ../apply/${OLD}_check.sql | grep -c ' | f | ')
[ "$missing" = 2 ] || fail "a picture without its old files fails $missing rows of the check, not 2"
apply < ../apply/${OLD}_apply.sql
[ "$(routes)" = "$before" ] || fail 'a route changed'

apply < ../migrations/20261224090000_publish_reader.sql
for table in signboard signboard_stop; do
  [ "$(value "select has_any_column_privilege('publish_reader', 'public.$table', 'select')")" = f ] \
    || fail "publish_reader reads $table"
done
apply -o /dev/null < ../migrations/20261022100000_backup_reader.sql
rows=$($PSQL -d "$DB" -v ON_ERROR_STOP=1 -qAt -c 'set role backup_reader' \
  -c 'select (select count(*) from public.signboard), (select count(*) > 0 from public.signboard_stop)')
[ "$rows" = '23|t' ] || fail "the backup reads $rows"
checked
$PSQL -d postgres -qc "drop database $DB" -c 'drop role backup_reader' -c 'drop role publish_reader'
echo 'signboard_library: applied (a second run stops whole), the check passed, one picture is kept once, the old signboards came in twice with no route touched, publish_reader reads nothing and the backup all of it'

DB=verify_signboard_library_revert
fresh
schema > /tmp/signboard-library-before.sql
apply < ../apply/${NAME}_apply.sql
apply < ../apply/${OLD}_apply.sql
refuses $NAME 'the library holds signboards. Nothing was changed'
apply -c "update public.signboard set name = 'Centris QC' where name = 'Centris'"
refuses $OLD 'changed since they were brought in: Centris QC. Nothing was changed'
apply -c "update public.signboard set name = 'Centris' where name = 'Centris QC'"
[ "$(value 'select count(*) from public.signboard')" = 23 ] || fail 'a refused undo removed a signboard'
for _ in 1 2; do
  out=$(apply < ../apply/${OLD}_revert.sql || true)
  [ -z "$out" ] || fail "taking the old signboards out: $out"
done
[ "$(value 'select count(*) from public.signboard')" = 0 ] || fail 'an old signboard is still there'
for _ in 1 2; do
  out=$(apply < ../apply/${NAME}_revert.sql || true)
  [ -z "$out" ] || fail "reverting: $out"
done
schema > /tmp/signboard-library-after.sql
diff -q /tmp/signboard-library-before.sql /tmp/signboard-library-after.sql >/dev/null \
  || { diff /tmp/signboard-library-before.sql /tmp/signboard-library-after.sql | head -20; fail 'the schema after revert differs'; }
[ "$(ledger)" = 0 ] || fail 'revert left the ledger row'
apply < ../apply/${NAME}_apply.sql
checked
$PSQL -d postgres -qc "drop database $DB" -c 'drop role if exists backup_reader'
echo 'signboard_library revert: refused while the library holds signboards, and the old ones while one is changed; then schema as before (twice), ledger row gone, re-apply passes the check'
