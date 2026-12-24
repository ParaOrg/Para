-- Para — close_map_reads: the map tables stop answering anyone but editors and Para's own readers
--
-- route, route_variant, stop, route_stop, stop_entry_point and takedown answered the publishable
-- key, which is in the page and in the repository: working columns, approved work before it is
-- published, and the project's monthly egress were anyone's. Nothing but the nightly publish used
-- that, and it reads as publish_reader now (20261224090000_publish_reader).
--
--   anon           loses its grants on all six, so a read is refused, not answered empty.
--   authenticated  keeps its grants, which editors need, and loses the policies that showed it
--                  the approved rows. A signed-in person who is no editor, a phone's anonymous
--                  sign-in too, reads no row. An editor reads every row, as before, through each
--                  table's _read_editor policy.
--
-- publish_reader, backup_reader and service_role are untouched, and so is every write rule. The
-- functions that read these tables for a contributor (public.get_my_uses) or an editor run with
-- their owner's rights and answer as before.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261224090100_close_map_reads_apply.sql, only after one nightly publish has read
-- as publish_reader (.scratch/close-database-reads/spec.md). Applied sooner, it stops the publish.
-- Undo: supabase/apply/20261224090100_close_map_reads_revert.sql.

-- On takedown this takes back the four columns 0018 granted one by one.
revoke select on table public.route, public.route_variant, public.stop, public.route_stop,
  public.stop_entry_point, public.takedown from anon;

drop policy route_read_approved on public.route;
drop policy route_variant_read_approved on public.route_variant;
drop policy stop_read_approved on public.stop;
drop policy route_stop_read_approved on public.route_stop;
drop policy stop_entry_point_read_approved on public.stop_entry_point;
drop policy takedown_read_public on public.takedown;
