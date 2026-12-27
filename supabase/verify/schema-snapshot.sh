#!/usr/bin/env bash
# The schema snapshot: supabase/schema/snapshot.sql is the public and private schemas as the live
# project has them, rebuilt here from every migration the ledger lists, in the ledger's order
# (migrations/README.md), each through its paste file where it has one, as the owner applied it.
# It is for reading what the database is now, in one file; it is never applied.
#
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/schema-snapshot.sh           # check
#   PSQL="docker exec -i pg-verify psql -U postgres" bash supabase/verify/schema-snapshot.sh --write   # rewrite
#
# The check fails when the snapshot differs from the rebuild: a migration recorded as applied, and
# added to APPLIED in ledger.sh, rewrites the snapshot in the same change (--write).
set -euo pipefail
cd "$(dirname "$0")"
export PSQL=${PSQL:?set PSQL to a psql command for a disposable server}
PG_DUMP=${PG_DUMP:-${PSQL/psql/pg_dump}}
SNAPSHOT=../schema/snapshot.sql
apply() { $PSQL -d "$DB" -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }

source ./ledger.sh

export DB=verify_schema_snapshot
$PSQL -d postgres -qc "set client_min_messages = warning" -c "drop database if exists $DB" -c "create database $DB"
sed '/^create role/d;/^grant anon, authenticated/d' bootstrap.sql | apply
apply_ledger

# With every applied migration in, no function is left for anon to run (anon-functions.sql).
open=$($PSQL -d "$DB" -qAt < anon-functions.sql)
[ -z "$open" ] || { echo "FAILED: anon may run: $open. Revoke it from anon by name in its migration, or list it in anon-functions.sql with the reason."; exit 1; }

rebuilt=$(mktemp)
# The database goes too: it holds rights of the roles other scripts here make and drop, and a role
# goes only once no database names it.
trap 'rm -f "$rebuilt"; $PSQL -d postgres -qc "drop database if exists $DB"' EXIT
{
  echo '-- ParaPo — the public and private schemas as the live project has them: schema only, no rows.'
  echo '-- Written by supabase/verify/schema-snapshot.sh --write from every migration the ledger lists,'
  echo '-- in its order. For reading what the database is now; never apply it. Each change still goes'
  echo '-- through its own migration in supabase/migrations/.'
  $PG_DUMP -d $DB --schema-only --no-owner --schema=public --schema=private \
    | grep -Ev '^.(un)?restrict ' | grep -Ev '^-- Dumped (from|by) '
} > "$rebuilt"

if [ "${1:-}" = --write ]; then
  cp "$rebuilt" "$SNAPSHOT"
  echo "schema snapshot: written ($(wc -l < "$SNAPSHOT") lines)"
  exit 0
fi
diff -q "$rebuilt" "$SNAPSHOT" >/dev/null \
  || { echo 'FAILED: supabase/schema/snapshot.sql is out of date: run schema-snapshot.sh --write'; diff "$SNAPSHOT" "$rebuilt" | head -20; exit 1; }
echo 'schema snapshot: matches every applied migration, in ledger order; anon may run no function'
