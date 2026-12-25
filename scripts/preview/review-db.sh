#!/usr/bin/env bash
# The isolated review preview's database (README.md, step 2): para_preview on
# the disposable server supabase/verify/run.sh has just checked, with every
# migration the live project has in ledger order (supabase/verify/ledger.sh), so what the studio
# asks before it publishes is there to answer; the publish's own login and the reads it closes to
# everyone else (20261224090000_publish_reader, 20261224090100_close_map_reads); the auth.uid()
# stand-in PostgREST needs, a login role for PostgREST and the fixture editor.
# Refuses anything but a local Docker container.
#   PSQL="docker exec -i para-review-db psql -U postgres" bash scripts/preview/review-db.sh
set -euo pipefail
cd "$(dirname "$0")/../../supabase/verify"
PSQL=${PSQL:?set PSQL to a psql command for the disposable preview container}
case "$PSQL" in docker\ exec*) ;; *) echo 'Refused: PSQL must be a local docker exec'; exit 1 ;; esac
apply() { $PSQL -d para_preview -v ON_ERROR_STOP=1 -q "$@" 2>&1 | { grep -v '^NOTICE\|^WARNING' || true; }; }
$PSQL -d postgres -qc "set client_min_messages = warning" -c "drop database if exists para_preview" \
  -c "drop role if exists publish_reader" -c "create database para_preview"
# run.sh made the roles on this server already; bootstrap.sql's other stand-ins are per database.
if $PSQL -d postgres -qAtc "select 1 from pg_roles where rolname = 'anon'" | grep -q 1; then
  sed '/^create role/d;/^grant anon, authenticated/d' bootstrap.sql | apply
else
  apply < bootstrap.sql
fi
# Supabase's auth role, which the signup hook migration grants to and a bare Postgres lacks.
$PSQL -d postgres -qAtc "select 1 from pg_roles where rolname = 'supabase_auth_admin'" | grep -q 1 \
  || $PSQL -d postgres -qc "create role supabase_auth_admin nologin"
source ./ledger.sh
apply_ledger
apply < ../migrations/20261224090000_publish_reader.sql
apply < ../migrations/20261224090100_close_map_reads.sql
apply <<'SQL'
-- PostgREST hands the claims over as one JSON setting; the verification
-- scripts set the subject alone. auth.uid() reads either.
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub'
  )::uuid
$$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator login password 'preview' noinherit;
  end if;
end $$;
grant anon, authenticated to authenticator;
-- As the owner sets it on the live project, with a password of its own (review-server.mjs).
alter role publish_reader with password 'preview';
-- The fixture's editor (review-fixture.mjs, PREVIEW_USER_ID).
insert into auth.users (id, is_anonymous) values ('00000000-0000-0000-0000-0000000000e1', false);
insert into private.editor (user_id) values ('00000000-0000-0000-0000-0000000000e1');
SQL
echo 'review preview database: para_preview as live, with close_map_reads, editor e1'
