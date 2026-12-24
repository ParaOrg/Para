// The publish's own way into the database: a login role, publish_reader, that may read the
// columns in map-columns.mjs of the published rows, and nothing else (its row security policies
// say which rows; supabase/migrations/20261224090000_publish_reader.sql). The address comes from
// PUBLISH_DATABASE_URL, a secret of the `publish` environment, and holds the role's password.
//
// The publish's log is copied into a public issue, where GitHub masks nothing, so no message here
// carries the address or the password, and no error is passed on with the one that caused it.
//
// Postgres itself writes each row as JSON, as Supabase's REST API has it do, so both ways of
// reading give the same values: a number for a bigint, one text for a time.
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { MAP_COLUMNS } from './map-columns.mjs';

export const READER_ROLE = 'publish_reader';
const TIMEOUT_S = 60;
const NOT_AN_ADDRESS =
  'PUBLISH_DATABASE_URL is not an address this can use. It must be ' +
  `postgresql://${READER_ROLE}.<project ref>:<password>@<pooler host>:5432/postgres, ` +
  'with the password percent-encoded (.scratch/close-database-reads/spec.md).';

/** Supabase signs its database certificates itself, under this root. */
const supabaseRoot = () =>
  readFileSync(new URL('./supabase-root-2021.crt', import.meta.url), 'utf8');

const isThisMachine = (host) => host === '127.0.0.1' || host === 'localhost';

/**
 * How to connect, from PUBLISH_DATABASE_URL. Always encrypted, with the server's certificate
 * checked against Supabase's root, whatever the address asks for; only a disposable database on
 * this machine is reached without. Refuses any login but publish_reader, so an owner's connection
 * string pasted by mistake is never used. Throws without quoting the address.
 */
export function readerOptions(address) {
  let options;
  try {
    const url = new URL(address);
    options = {
      isPostgres: /^postgres(ql)?:$/.test(url.protocol),
      host: url.hostname,
      port: Number(url.port || 5432),
      username: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)) || 'postgres',
    };
  } catch {
    throw new Error(NOT_AN_ADDRESS);
  }
  const { isPostgres, ...connection } = options;
  if (!isPostgres || !connection.host || !connection.password) throw new Error(NOT_AN_ADDRESS);
  if (connection.username.split('.')[0] !== READER_ROLE) {
    throw new Error(
      `PUBLISH_DATABASE_URL signs in as another user. The publish reads only as ${READER_ROLE}, ` +
        'which can read the published map and nothing else.',
    );
  }
  return {
    ...connection,
    ssl: isThisMachine(connection.host) ? false : { ca: supabaseRoot(), rejectUnauthorized: true },
    max: 1,
    // Holds through either of Supabase's poolers: nothing prepared, one query at a time.
    prepare: false,
    max_pipeline: 1,
    fetch_types: false,
    connect_timeout: 30,
    query_timeout: TIMEOUT_S,
    onnotice: () => {},
  };
}

const list = (alias, table) => MAP_COLUMNS[table].map((c) => `${alias}.${c}`).join(', ');

/** The reads, by the name the publish calls their rows. Row security leaves only published rows. */
export const READER_SQL = {
  directionRows: `select to_json(t)::text as row from (
    select ${list('v', 'route_variant')},
      (select to_json(r) from (
        select ${list('r', 'route')} from public.route r where r.id = v.route_id
      ) r) as route
    from public.route_variant v
  ) t order by t.id`,
  hotspotRows: `select to_json(t)::text as row from (
    select ${list('s', 'stop')} from public.stop s
  ) t order by t.id`,
  linkRows: `select to_json(t)::text as row from (
    select ${list('l', 'route_stop')} from public.route_stop l
  ) t order by t.route_variant_id, t.stop_sequence, t.stop_id`,
  entryRows: `select to_json(t)::text as row from (
    select ${list('e', 'stop_entry_point')} from public.stop_entry_point e
  ) t order by t.stop_id, t.position`,
  takedownRows: `select to_json(t)::text as row from (
    select ${list('d', 'takedown')} from public.takedown d where d.put_back_at is null
  ) t order by t.kind, t.subject_id`,
};

/** Every column the role may read and every table it may write, outside Postgres's own schemas. */
export const RIGHTS_SQL = `
  select n.nspname || '.' || c.relname as name, a.attname as column,
    has_table_privilege(c.oid, 'insert, update, delete, truncate')
      or has_any_column_privilege(c.oid, 'insert, update') as writes
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
  where c.relkind in ('r', 'p', 'v', 'm', 'f')
    and n.nspname not in ('pg_catalog', 'information_schema') and n.nspname !~ '^pg_(toast|temp)'
    and has_schema_privilege(n.oid, 'usage')
    and (has_column_privilege(c.oid, a.attnum, 'select')
      or has_table_privilege(c.oid, 'insert, update, delete, truncate')
      or has_any_column_privilege(c.oid, 'insert, update'))
  order by 1, 2`;

/** What the role may do beyond reading the published map's columns, one line each, or none. */
export function readerLeaks({ who, rights }) {
  const leaks = [];
  if (who.name !== READER_ROLE) leaks.push(`the publish is signed in as another role`);
  if (who.sees_all) leaks.push(`${READER_ROLE}: row security does not hold it. Not publishing.`);
  for (const { name, column, writes } of rights) {
    const [schema, table] = name.split('.');
    if (writes) leaks.push(`${name}: ${READER_ROLE} may write it. Not publishing.`);
    else if (schema !== 'public' || !MAP_COLUMNS[table]?.includes(column))
      leaks.push(`${name}.${column}: ${READER_ROLE} may read it. Not publishing.`);
  }
  return [...new Set(leaks)];
}

/** Everything the publish needs, read at one moment of the database, and the connection closed. */
async function readAll(options) {
  const sql = postgres(options);
  try {
    return await sql.begin('isolation level repeatable read read only', async (tx) => {
      await tx.unsafe(`set local timezone to 'UTC'`);
      await tx.unsafe(`set local statement_timeout to '${TIMEOUT_S}s'`);
      const all = {};
      for (const [name, text] of Object.entries(READER_SQL)) {
        all[name] = (await tx.unsafe(text)).map(({ row }) => JSON.parse(row));
      }
      const [who] = await tx.unsafe(
        `select rolname as name, rolsuper or rolbypassrls as sees_all
         from pg_roles where rolname = current_user`,
      );
      all.rights = { who, rights: [...(await tx.unsafe(RIGHTS_SQL))] };
      return all;
    });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/** Refused by the database itself: asking again would only be refused again. */
const isRefusal = (e) => /^(28|42)/.test(String(e?.code ?? ''));

/** The reads the publish makes, as publish_reader: one connection, once, tried again once. */
export function postgresReader(options) {
  const said = (e) => {
    const code = e?.code ? ` (${e.code})` : '';
    const text = String(e?.message || 'no answer').replaceAll(options.password, '<password>');
    return new Error(`The database did not answer ${READER_ROLE}: ${text}${code}`);
  };
  let all;
  const read = () =>
    (all ??= readAll(options)
      .catch((e) => {
        if (isRefusal(e)) throw e;
        return readAll(options);
      })
      .catch((e) => {
        throw said(e);
      }));
  return {
    async tables() {
      const { directionRows, hotspotRows, linkRows, entryRows } = await read();
      return { directionRows, hotspotRows, linkRows, entryRows };
    },
    takedowns: async () => (await read()).takedownRows,
    leaks: async () => readerLeaks((await read()).rights),
  };
}
