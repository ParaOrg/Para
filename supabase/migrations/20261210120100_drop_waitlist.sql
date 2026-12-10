-- Para — drop_waitlist: the waitlist and every email on it go, for good
--
-- APPLY ONLY AFTER THE OWNER'S ANNOUNCEMENT: once the owner has told the
-- people on the list that Para is live, the emails have done their one job
-- and are deleted with the table. A drop cannot be taken back: export the
-- list first if a copy must be kept anywhere, and keep it out of the repo.
--
-- Needs 20261210120000_stop_waitlist_writes.sql first, so no email can have
-- arrived since the announcement went out.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261210120100_drop_waitlist_apply.sql. Its revert makes the
-- table again, empty: no email comes back.

drop table public.waitlist;
