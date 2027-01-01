-- Para: read-only counts for the data-licensing map (README.md beside this file).
--
-- For the owner to run in the Supabase SQL editor, one numbered block at a time. Every statement is
-- a SELECT: nothing is changed. They answer counts, dates and route names, and show no person's
-- name, email, number, words or location. "approved" is what is approved now, so the totals may
-- differ a little from the last published map. No agent has run them on the live database.

-- 1. How many published road and line directions have each kind of stretch.
--    "snapped" came from the OSM-based router; "freehand" is straight, curved or drawn by hand, or
--    a stretch the router refused. Freehand does NOT prove independent: the train lines may be
--    stored as freehand over OSM's track, and a corner may have been placed over the OSM map.
with stretch as (
  select r.mode, v.id, s.value ->> 'snap' as snap
  from public.route_variant v
  join public.route r on r.id = v.route_id
  left join lateral jsonb_array_elements(v.segments) s on true
  where r.status = 'approved' and v.shape is not null
)
select mode,
  count(distinct id) as directions,
  count(*) filter (where snap = 'snapped') as snapped_stretches,
  count(*) filter (where snap = 'freehand') as freehand_stretches,
  count(distinct id) filter (where snap = 'snapped') as directions_with_any_snapped
from stretch group by mode order by mode;

-- 2. The same by length: kilometres snapped and kilometres freehand, by mode (flat-earth metres,
--    close enough for a share).
with point as (
  select r.mode, v.id, s.n as stretch, s.value ->> 'snap' as snap, p.n as at,
    (p.value ->> 0)::float8 as lng, (p.value ->> 1)::float8 as lat
  from public.route_variant v
  join public.route r on r.id = v.route_id
  cross join lateral jsonb_array_elements(v.segments) with ordinality as s(value, n)
  cross join lateral jsonb_array_elements(s.value -> 'coordinates') with ordinality as p(value, n)
  where r.status = 'approved' and v.shape is not null
), step as (
  select mode, snap,
    111320 * sqrt(
      power((lng - lag(lng) over w) * cos(radians(lat)), 2) + power(lat - lag(lat) over w, 2)
    ) as metres
  from point window w as (partition by id, stretch order by at)
)
select mode,
  round((sum(metres) filter (where snap = 'snapped') / 1000)::numeric, 1) as km_snapped,
  round((sum(metres) filter (where snap = 'freehand') / 1000)::numeric, 1) as km_freehand
from step group by mode order by mode;

-- 3. Directions with no snapped stretch at all. 0 stretches means the row records none, so its
--    origin is unknown. Directions with both kinds are in queries 1 and 2, not here.
select r.mode, r.route_code, v.direction_name, jsonb_array_length(v.segments) as stretches
from public.route_variant v
join public.route r on r.id = v.route_id
where r.status = 'approved' and v.shape is not null
  and not exists (
    select 1 from jsonb_array_elements(v.segments) s where s.value ->> 'snap' = 'snapped'
  )
order by r.mode, v.direction_name;

-- 4. Routes recorded as started from an OSM route. Kept only since the link table was added
--    (migration 20261201090000), so an earlier start is not counted: this is a minimum.
select count(distinct l.route_id) as routes_linked_to_osm,
  count(distinct l.route_id) filter (where r.status = 'approved') as of_those_published,
  min(l.linked_at)::date as first_link, max(l.linked_at)::date as last_link
from public.osm_route_link l left join public.route r on r.id = l.route_id;

-- 5. Hotspots by what their note says of their source. MRT-7's 12 stations have no line, so they
--    count under '(road)'.
select kind, coalesce(line, '(road)') as line,
  count(*) as hotspots,
  count(*) filter (where note ~* '^OpenStreetMap (way|node|relation)/') as noted_from_osm,
  count(*) filter (where note is null or btrim(note) = '') as no_note,
  count(*) filter (where note is not null and btrim(note) <> ''
    and note !~* '^OpenStreetMap (way|node|relation)/') as other_note
from public.stop where status = 'approved'
group by kind, line order by kind, line;

-- 6. How many directions and hintuans were drawn from contributors' recordings, and under which
--    consent text each recording was sent (1 to 3: a consent screen; 4: no screen, having an
--    account was the agreement, or a recording that carried no version; 5 or later: a choice
--    recorded in contributor_consent). It includes drafts and drawings never published, and misses
--    drawings an editor marked as not from the recording.
select c.consent_version, u.kind,
  count(distinct u.subject_id) as drawn_things,
  count(distinct u.contribution_id) as recordings_used
from public.contribution_use u join public.contribution c on c.id = u.contribution_id
group by c.consent_version, u.kind order by 1, 2;

-- 7. All recordings by consent text, with the choices on them and the withdrawn ones.
select consent_version, count(*) as recordings,
  count(*) filter (where may_sell) as may_sell,
  count(*) filter (where may_train) as may_train,
  count(*) filter (where consent_withdrawn_at is not null) as withdrawn,
  count(*) filter (where unlinked) as no_longer_tied_to_a_person,
  min(started_at)::date as first, max(started_at)::date as last
from public.contribution group by consent_version order by consent_version;

-- 8. How many people made the published routes and hotspots (not each direction): the number of different accounts, not who they are.
--    owner_id is who made the row; last_saved_by is who last saved it (approximate before 2026-11-05).
select 'routes' as what, count(*) as rows, count(distinct owner_id) as makers,
  count(distinct last_saved_by) as last_savers
from public.route where status = 'approved'
union all
select 'hotspots', count(*), count(distinct owner_id), count(distinct last_saved_by)
from public.stop where status = 'approved';
