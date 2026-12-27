// The signboard library as the studio's two stand-ins answer for it
// (fake-studio-db.mjs, save-studio.mjs): the tables `signboard` and
// `signboard_stop`, and save_signboard (20261224100000_signboard_library.sql).
// A suite that seeds neither has a database without the library, as the live
// one is until the migration is applied: PostgREST then knows no such table,
// and the studio works without one.

export const SIGNBOARD_TABLES = ['signboard', 'signboard_stop'];

/** PostgREST's answer about a table that is not there. */
export const tableNotThere = (table) => ({
  status: 404,
  body: {
    code: 'PGRST205',
    details: null,
    hint: null,
    message: `Could not find the table 'public.${table}' in the schema cache`,
  },
});

const refused = (status, code, message) => ({
  status,
  body: { code, message, details: null, hint: null },
});

/** save_signboard: a signboard's name, and the hotspots added and removed, together; a new one with its file. */
export function saveSignboard(tables, body, { newId, now }) {
  const {
    p_id: id = null,
    p_name: name = null,
    p_added: added = [],
    p_removed: removed = [],
  } = body;
  if (name === null ? !id : !name.trim())
    return refused(400, '23514', 'new row for relation "signboard" violates check constraint');
  let row = tables.signboard.find((s) => s.id === id);
  if (id && !row) return refused(400, 'P0002', 'no such signboard');
  if (!row) {
    const isKnown = tables.signboard.some((s) => s.fingerprint === body.p_fingerprint);
    if (isKnown)
      return refused(409, '23505', 'duplicate key value violates unique constraint "signboard"');
    row = {
      id: newId(),
      file_name: body.p_file_name,
      other_file_names: [],
      fingerprint: body.p_fingerprint,
      made_at: now,
      taken_out_at: null,
    };
    tables.signboard.push(row);
  }
  row.name = name?.trim() ?? row.name;
  tables.signboard_stop = tables.signboard_stop
    .filter(
      (link) => link.signboard_id !== row.id || ![...added, ...removed].includes(link.stop_id),
    )
    .concat(added.map((stop_id) => ({ signboard_id: row.id, stop_id })));
  return { status: 200, body: row.id };
}
