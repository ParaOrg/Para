-- Para — check the old signboards came in, after 20261224110000_old_signboards_apply.sql.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Read-only: 23 rows, one a
-- signboard, most used first, with its hotspots and how many directions list it. Then 4 rows, every `ok` should
-- be t. A signboard changed in the studio since shows as it is now.

select s.name,
       coalesce((select string_agg(distinct coalesce(h.informal, h.name), ', ')
                 from public.signboard_stop l join public.stop h on h.id = l.stop_id
                 where l.signboard_id = s.id), 'No hotspot yet') as hotspots,
       (select count(*) from public.signboard_stop l where l.signboard_id = s.id) as boxes,
       cardinality(s.file_name || s.other_file_names) as files,
       (select count(*) from public.route_variant v
        where v.signboards && (s.file_name || s.other_file_names)) as directions
from public.signboard s
where s.made_by is null
order by directions desc, s.name;

select 1 as n, 'the library holds the 23 old pictures' as what,
       (select count(*) from public.signboard where made_by is null) >= 23 as ok
union all
select 2, 'with their 39 files, each once',
       (select count(*) = count(distinct f) and count(*) >= 39
        from public.signboard s, unnest(s.file_name || s.other_file_names) as f where s.made_by is null)
union all
select 3, 'every signboard a published route lists is in it',
       not exists (select 1 from public.route r join public.route_variant v on v.route_id = r.id,
                     unnest(v.signboards) as f
                   where r.status = 'approved'
                     and not exists (select 1 from public.signboard s
                                     where f = any (s.file_name || s.other_file_names)))
union all
select 4, 'every hotspot they name is a published one',
       not exists (select 1 from public.signboard s join public.signboard_stop l on l.signboard_id = s.id
                   join public.stop h on h.id = l.stop_id
                   where s.made_by is null and h.status <> 'approved')
order by n;
