#!/usr/bin/env bash
# The isolated contributions preview's database. Every applied migration in
# ledger order on a disposable Postgres (supabase/verify/ledger.sh), each through
# its paste file where it has one, then what PostgREST needs (a login role) and
# the preview editor.
# Refuses anything but a local Docker container.
#   PSQL="docker exec -i para-preview-db psql -U postgres" bash scripts/preview/contributions-db.sh
set -euo pipefail
cd "$(dirname "$0")/../../supabase/verify"
PSQL=${PSQL:?set PSQL to a psql command for the disposable preview container}
case "$PSQL" in docker\ exec*) ;; *) echo 'Refused: PSQL must be a local docker exec'; exit 1 ;; esac
apply() { $PSQL -d postgres -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
apply < bootstrap.sql
# Supabase's auth role, which the signup hook migration grants to and a bare Postgres lacks.
$PSQL -d postgres -qAtc "select 1 from pg_roles where rolname = 'supabase_auth_admin'" | grep -q 1 \
  || $PSQL -d postgres -qc "create role supabase_auth_admin nologin"
source ./ledger.sh
apply_ledger
apply <<'SQL'
-- PostgREST hands the claims over as one JSON setting; the verification
-- scripts set the subject alone. auth.uid() reads either.
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub'
  )::uuid
$$;
create role authenticator login password 'preview' noinherit;
grant anon, authenticated to authenticator;
insert into auth.users (id, is_anonymous) values ('00000000-0000-0000-0000-0000000000e1', false);
insert into private.editor (user_id) values ('00000000-0000-0000-0000-0000000000e1');
SQL
echo 'preview database: migrations applied, contributions on, editor e1'
