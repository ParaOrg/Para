// The columns the publish reads, by table, and no other: no owner ids, no control points, no
// segments. Both ways of reading ask for exactly these (read-database.mjs), and publish_reader is
// granted exactly these (supabase/migrations/20261224090000_publish_reader.sql;
// supabase/verify/close-map-reads.sh compares the two). A column added here needs a migration that
// grants it to publish_reader, applied before this reaches main.
export const MAP_COLUMNS = {
  route_variant: [
    'id',
    'route_id',
    'direction_name',
    'origin_terminal',
    'destination_terminal',
    'shape',
    'confidence',
    'reversed',
    'signboards',
  ],
  route: [
    'id',
    'revision',
    'signboard',
    'route_code',
    'long_name',
    'mode',
    'fare_note',
    'head_stop_id',
    'tail_stop_id',
    'via',
    'is_loop',
  ],
  stop: [
    'id',
    'revision',
    'name',
    'informal',
    'aliases',
    'kind',
    'point',
    'area',
    'note',
    'created_at',
    'line',
    'bound',
  ],
  route_stop: ['route_variant_id', 'stop_id', 'stop_sequence'],
  // A station's entrances.
  stop_entry_point: ['stop_id', 'position', 'bound', 'point'],
  // What editors took down, for the shrink guard.
  takedown: ['kind', 'subject_id', 'put_back_at'],
};
