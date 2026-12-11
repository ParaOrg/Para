-- Para — checks after applying drop_waitlist. Read-only: 2 rows, every ok should be t.
select 1 as n, 'the list is gone' as what, to_regclass('public.waitlist') is null as ok
union all
select 2, 'the ledger has drop_waitlist once',
  (select count(*) = 1 from supabase_migrations.schema_migrations where name = 'drop_waitlist')
order by 1;
