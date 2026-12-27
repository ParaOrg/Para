-- Para — check 20261224100000_signboard_library.sql on the live project, after its apply.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Part one adds two test
-- editors, a signed-in account that is no editor, two hotspots and a few signboards, proves who
-- may do what, and rolls all of it back: it raises "FAILED: ..." on the first wrong result, and
-- ends with ROLLBACK and no error. It proves:
--   - an editor adds a signboard with its hotspots, stamped as theirs, and another editor renames
--     it, changes its hotspots, takes it out and puts it back;
--   - the same picture is refused a second time, and so is a file name another signboard holds,
--     among its other files too;
--   - two editors on one signboard keep each other's name and hotspots;
--   - a hotspot that is gone is left out of a save, and one deleted takes its rows with it;
--   - an editor cannot change a picture or its file names, or delete a signboard;
--   - an account that is no editor reads nothing and writes nothing, and so does anon.
-- Part two is read-only: 7 rows, every `ok` should be t.

-- Part one: rolled back.
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
grant execute on function pg_temp.check(boolean, text) to authenticated;

-- Ids start 7e7e7ea1 so nothing live shares them: e1 and e2 are editors, f1 is not.
insert into auth.users (id, is_anonymous) values
  ('7e7e7ea1-0000-0000-0000-0000000000e1', false), ('7e7e7ea1-0000-0000-0000-0000000000e2', false),
  ('7e7e7ea1-0000-0000-0000-0000000000f1', false);
insert into private.editor (user_id) values
  ('7e7e7ea1-0000-0000-0000-0000000000e1'), ('7e7e7ea1-0000-0000-0000-0000000000e2');
insert into public.stop (id, owner_id, name, kind, point, area)
select id::uuid, '7e7e7ea1-0000-0000-0000-0000000000e1', name, 'hintuan',
       '{"type":"Point","coordinates":[121.4,14.6]}'::jsonb,
       '{"type":"Polygon","coordinates":[[[121.39,14.59],[121.41,14.59],[121.41,14.61],[121.39,14.61],[121.39,14.59]]]}'::jsonb
from (values ('7e7e7ea1-0000-0000-0000-0000000000a1', 'Verify hintuan one'),
             ('7e7e7ea1-0000-0000-0000-0000000000a2', 'Verify hintuan two')) as s(id, name);

do $$
declare
  e1 constant uuid := '7e7e7ea1-0000-0000-0000-0000000000e1';
  e2 constant uuid := '7e7e7ea1-0000-0000-0000-0000000000e2';
  f1 constant uuid := '7e7e7ea1-0000-0000-0000-0000000000f1';
  one constant uuid := '7e7e7ea1-0000-0000-0000-0000000000a1';
  two constant uuid := '7e7e7ea1-0000-0000-0000-0000000000a2';
  gone constant uuid := '7e7e7ea1-0000-0000-0000-0000000000a9';
  file constant text := '7e7e7ea1-0000-0000-0000-0000000000b1.svg';
  copy constant text := '7e7e7ea1-0000-0000-0000-0000000000b2.svg';
  other constant text := '7e7e7ea1-0000-0000-0000-0000000000b3.svg';
  picture constant text := '7e7e7ea1' || repeat('0', 55) || '1';
  picture_2 constant text := '7e7e7ea1' || repeat('0', 55) || '2';
  board uuid;
  changed integer;
begin
  -- e1 adds one, with its hotspots; one that is gone is left out.
  perform set_config('request.jwt.claim.sub', e1::text, true);
  set local role authenticated;
  board := public.save_signboard('  Verify board ', array[one, gone], '{}', null, file, picture);
  perform pg_temp.check((select name = 'Verify board' and made_by = e1 and taken_out_at is null
                         from public.signboard where id = board), 'an editor adds a signboard, stamped as theirs');
  perform pg_temp.check((select array_agg(stop_id) from public.signboard_stop where signboard_id = board) = array[one],
                        'its hotspots are saved with it, one that is gone left out');
  begin
    perform public.save_signboard('Verify board again', '{}', '{}', null, other, picture);
    raise exception 'FAILED: the same picture was kept twice';
  exception when unique_violation then null;
  end;
  begin
    perform public.save_signboard('Verify board again', '{}', '{}', null, file, picture_2);
    raise exception 'FAILED: two signboards hold one file name';
  exception when unique_violation then null;
  end;
  begin
    insert into public.signboard (name, file_name, fingerprint, made_by) values ('Verify', other, picture_2, e2);
    raise exception 'FAILED: an editor added a signboard stamped as another''s';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.signboard set fingerprint = picture_2 where id = board;
    raise exception 'FAILED: an editor changed a signboard''s picture';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.signboard set other_file_names = array[copy] where id = board;
    raise exception 'FAILED: an editor changed a signboard''s file names';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.signboard where id = board;
    raise exception 'FAILED: an editor deleted a signboard';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_signboard('Verify', '{}', '{}', gone);
    raise exception 'FAILED: a signboard that is not there was saved';
  exception when no_data_found then null;
  end;
  reset role;

  -- Its other files count as its own.
  update public.signboard set other_file_names = array[copy] where id = board;
  perform set_config('request.jwt.claim.sub', e2::text, true);
  set local role authenticated;
  begin
    perform public.save_signboard('Verify board again', '{}', '{}', null, copy, picture_2);
    raise exception 'FAILED: a file name among another signboard''s other files was taken';
  exception when unique_violation then null;
  end;

  -- e2 renames e1's, changes its hotspots, takes it out and puts it back.
  perform public.save_signboard('Verify board two', array[two], array[one], board);
  perform pg_temp.check((select name from public.signboard where id = board) = 'Verify board two'
                        and (select array_agg(stop_id) from public.signboard_stop where signboard_id = board) = array[two],
                        'another editor renames it and changes its hotspots');
  -- A save by an editor whose page was opened before that: what e2 changed is kept.
  perform public.save_signboard(p_added => array[one], p_id => board);
  perform pg_temp.check((select name from public.signboard where id = board) = 'Verify board two'
                        and (select array_agg(stop_id order by stop_id) from public.signboard_stop where signboard_id = board) = array[one, two],
                        'a save that adds a hotspot keeps the name and the hotspot another editor gave it');
  perform public.save_signboard(p_removed => array[one], p_id => board);
  perform pg_temp.check((select array_agg(stop_id) from public.signboard_stop where signboard_id = board) = array[two],
                        'a save that removes a hotspot removes that one alone');
  update public.signboard set taken_out_at = now() where id = board;
  perform pg_temp.check((select taken_out_at from public.signboard where id = board) is not null, 'an editor takes it out');
  update public.signboard set taken_out_at = null where id = board;
  perform pg_temp.check((select taken_out_at from public.signboard where id = board) is null, 'an editor puts it back');
  reset role;

  -- f1, signed in but no editor, reads nothing and changes nothing.
  perform set_config('request.jwt.claim.sub', f1::text, true);
  set local role authenticated;
  perform pg_temp.check(not exists (select 1 from public.signboard) and not exists (select 1 from public.signboard_stop),
                        'an account that is no editor reads no signboard');
  begin
    perform public.save_signboard('Verify', '{}', '{}', null, other, picture_2);
    raise exception 'FAILED: an account that is no editor added a signboard';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_signboard('Verify', array[one], '{}', board);
    raise exception 'FAILED: an account that is no editor changed a signboard';
  exception when no_data_found then null;
  end;
  begin
    insert into public.signboard_stop (signboard_id, stop_id) values (board, one);
    raise exception 'FAILED: an account that is no editor added a hotspot to a signboard';
  exception when insufficient_privilege then null;
  end;
  update public.signboard set name = 'Verify' where id = board;
  get diagnostics changed = row_count;
  perform pg_temp.check(changed = 0, 'an account that is no editor renames no signboard');
  delete from public.signboard_stop where signboard_id = board;
  get diagnostics changed = row_count;
  perform pg_temp.check(changed = 0, 'an account that is no editor removes no hotspot');
  reset role;

  -- anon is refused.
  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  begin
    perform 1 from public.signboard;
    raise exception 'FAILED: anon read the signboards';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.signboard_stop;
    raise exception 'FAILED: anon read the signboards'' hotspots';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_signboard('Verify', '{}', '{}', null, other, picture_2);
    raise exception 'FAILED: anon saved a signboard';
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- A hotspot deleted takes its rows with it, and the signboard stays.
  delete from public.stop where id = two;
  perform pg_temp.check(not exists (select 1 from public.signboard_stop where signboard_id = board)
                        and exists (select 1 from public.signboard where id = board),
                        'a deleted hotspot takes its rows with it, and the signboard stays');
end $$;
rollback;

-- Part two: read-only.
select 1 as n, 'both tables are there, with row security on' as what,
       (select count(*) from pg_class
        where oid in (to_regclass('public.signboard'), to_regclass('public.signboard_stop')) and relrowsecurity) = 2 as ok
union all
select 2, 'their six rules, for authenticated alone (the backup''s own aside)',
       (select array_agg(tablename || ' ' || cmd order by tablename, cmd) from pg_policies
        where schemaname = 'public' and tablename in ('signboard', 'signboard_stop')
          and roles = array['authenticated']::name[])
       = array['signboard INSERT', 'signboard SELECT', 'signboard UPDATE',
               'signboard_stop DELETE', 'signboard_stop INSERT', 'signboard_stop SELECT']
       and not exists (select 1 from pg_policies
                       where schemaname = 'public' and tablename in ('signboard', 'signboard_stop')
                         and roles <> array['authenticated']::name[] and policyname <> 'backup_reader_read')
union all
select 3, 'anon, service_role and publish_reader hold no privilege on them',
       not exists (select 1 from pg_roles r, unnest(array['public.signboard', 'public.signboard_stop']) as t(tbl),
                     unnest(array['select', 'insert', 'update', 'references']) as p(privilege)
                   where r.rolname in ('anon', 'service_role', 'publish_reader')
                     and (has_any_column_privilege(r.rolname, t.tbl, p.privilege)
                          or has_table_privilege(r.rolname, t.tbl, 'delete')
                          or has_table_privilege(r.rolname, t.tbl, 'truncate')))
union all
select 4, 'an editor adds a name, a file and a picture, and changes only the name and when it was taken out',
       (select array_agg(p.privilege || ' ' || a.attname order by p.privilege, a.attname)
        from pg_attribute a, unnest(array['insert', 'update']) as p(privilege)
        where a.attrelid = 'public.signboard'::regclass and a.attnum > 0 and not a.attisdropped
          and has_column_privilege('authenticated', a.attrelid, a.attnum, p.privilege))
       = array['insert file_name', 'insert fingerprint', 'insert name', 'update name', 'update taken_out_at']
union all
select 5, 'nobody but the owner deletes a signboard',
       not has_table_privilege('authenticated', 'public.signboard', 'delete')
union all
select 6, 'save_signboard is for signed-in accounts, under the rules above',
       has_function_privilege('authenticated', 'public.save_signboard(text, uuid[], uuid[], uuid, text, text)', 'execute')
       and not has_function_privilege('anon', 'public.save_signboard(text, uuid[], uuid[], uuid, text, text)', 'execute')
       and not (select prosecdef from pg_proc
                where oid = 'public.save_signboard(text, uuid[], uuid[], uuid, text, text)'::regprocedure)
union all
select 7, 'the ledger has signboard_library once',
       (select count(*) from supabase_migrations.schema_migrations where name = 'signboard_library') = 1
order by n;
