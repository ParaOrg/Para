-- Para — what the clean-up in 20261223090000_contributor_consent_apply.sql will touch.
--
-- Paste it into the SQL editor and run it BEFORE the apply. Read-only: it changes nothing. It counts,
-- and shows no one's words.
select
  count(*) as rides_stored,
  count(*) filter (where unlinked) as rides_from_deleted_accounts,
  count(*) filter (where unlinked and jsonb_path_exists(events, '$[*].note')) as of_those_with_notes,
  coalesce(sum(jsonb_array_length(jsonb_path_query_array(events, '$[*].note'))) filter (where unlinked), 0)
    as notes_to_erase
from public.contribution;
