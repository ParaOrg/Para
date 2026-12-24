#!/usr/bin/env bash
# The migrations the live project has, in the ledger's order (migrations/README.md). Sourced by
# schema-snapshot.sh and scripts/preview/contributions-db.sh, so both build the same database.
# 20261022100000_backup_reader has no ledger row, but the live project has it. It comes last: its
# grants cover each table that is there when it runs, and live's cover the newest ones.
# When a migration is recorded as applied, add it here and rewrite the snapshot.
APPLIED=(
  0001_init 0002_pin_function_search_path 0003_rls_performance 0004_stop_hotspot 0005_editor_role
  0006_route_ends 0007_stop_names 0008_route_borrow 0009_overview 0010_signboards 0011_rail 0012_ferry
  0015_shared_editing 0013_hotspot_points 0014_terminal_place_unique 0016_finish_terminal_index
  0017_anon_writes_revoked 0021_loops 0018_review 0022_draft_ops
  20261019125900_contributions 20261018112757_reviewed_draft_approval 20261022090000_contribution_use
  20261023090000_signup_hook 20261024090000_contributor_accounts 20261030090000_am_i_editor
  20261026090000_draft_update_own 20261031090000_account_stats 20261031100000_delete_my_account
  20261031110000_contribution_fare 20261101090000_delete_account_keep_uploads
  20261105090000_delete_account_refuse_uploads 20261105120000_review_rules
  20261105130000_draft_update_makerless 20261105180000_keep_uploads_on_user_delete
  20261105160000_draft_published 20261105190000_lock_map_tables
  20261105200000_drop_dead_weight 20261106090000_my_contribution_uses
  20261110190000_retire_review_steps 20261112120000_waitlist
  20261112100000_drop_inert_write_policies
  20261125090000_edsa_carousel 20261128090000_discard_stale_draft
  20261128120000_refresh_draft_base_maker 20261201090000_osm_route_link
  20261215090000_many_terminals_per_place 20261223090000_contributor_consent
  20261223100000_box_bound_and_entry_points 20261210120000_stop_waitlist_writes
  20261022100000_backup_reader
)

# Every migration in APPLIED, each through its paste file where it has one, as the owner applied it.
# Given a name in APPLIED, only those before it: the database as live had it before that one, for
# the script that checks it (many-terminals.sh).
# close_map_reads' paste file refuses until the owner has changed a line in it, and over an empty
# map, as these databases are; so it goes in as the plain migration, with the ledger row the paste
# file writes. close-map-reads.sh runs the paste file itself.
# The caller defines apply() and runs from supabase/verify.
apply_ledger() {
  local name file before=${1:-}
  for name in "${APPLIED[@]}"; do
    [ "$name" = "$before" ] && return
    # 0018 and 0022's paste files carry the number alone (0018_apply.sql).
    if [ "$name" = 20261224090100_close_map_reads ]; then
      file=../apply/${name}_apply.sql
      apply < "../migrations/${name}.sql"
      sed -n '/^insert into supabase_migrations.schema_migrations/,/;$/p' "$file" | apply
    elif [ -f "../apply/${name}_apply.sql" ]; then apply < "../apply/${name}_apply.sql"
    elif [ -f "../apply/${name%%_*}_apply.sql" ]; then apply < "../apply/${name%%_*}_apply.sql"
    else apply -o /dev/null < ../migrations/${name}.sql; fi
  done
}
