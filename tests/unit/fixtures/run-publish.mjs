// Runs the publish itself (scripts/publish/publish-map.mjs) on made-up rows: a copy of it in a
// folder of its own, its rules the repository's src/, its reads answered here. Nothing is asked of
// any database, and nothing is written outside the folder.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = new URL('../../../', import.meta.url);

/** The rows the publish reads, by table, for a map in the file's shape; `entries` are stop_entry_point's. */
export function tablesOf({ variants, stops, links }, entries = []) {
  return {
    route_variant: variants.map((v) => ({
      ...v,
      signboards: [],
      route: { route_code: null, is_loop: false, revision: 1, ...v.route },
    })),
    stop: stops.map((s) => ({ line: null, bound: null, revision: 1, ...s })),
    route_stop: links,
    stop_entry_point: entries,
  };
}

/** What stands in for the `postgres` package: publish_reader's reads, answered from the tables. */
const fakePostgres = (tables, refusal) => `
const tables = ${JSON.stringify(tables)};
const refusal = ${JSON.stringify(refusal ?? null)};
const answer = (text) => {
  if (text.includes('has_column_privilege')) return [];
  if (text.includes('from pg_roles')) return [{ name: 'publish_reader', sees_all: false }];
  const table = /from public\\.(\\w+) [a-z]\\n/.exec(text)?.[1] ?? /from public\\.(takedown)/.exec(text)?.[1];
  return table ? (tables[table] ?? []).map((row) => ({ row: JSON.stringify(row) })) : [];
};
export default () => ({
  begin: async (_, run) => {
    if (refusal) throw Object.assign(new Error(refusal.message), { code: refusal.code });
    return run({ unsafe: async (text) => answer(text) });
  },
  end: async () => {},
});
`;

/** publish_reader's address as the publish is handed it, its password `hunter%2` once read. */
export const READER_ADDRESS =
  'postgresql://publish_reader.ref:hunter%252@pooler.invalid:5432/postgres';

/**
 * The folder public/data/ of a publish of these tables; every other table answers with no row.
 * - `reader`: read as publish_reader. `refusal`, { message, code }, is what the database says to it
 *   instead of an answer.
 * - `isClosed`: the publishable key may not read the map's tables.
 * - `root`: the folder of an earlier run, to publish over it. `force`: with --force.
 * Throws with the run's own output when the publish stops.
 */
export function runPublish(tables, { reader = false, refusal, isClosed, root: over, force } = {}) {
  const root = over ?? realpathSync(mkdtempSync(join(tmpdir(), 'publish-run-')));
  mkdirSync(join(root, 'scripts'), { recursive: true });
  cpSync(fileURLToPath(new URL('scripts/publish', REPO)), join(root, 'scripts', 'publish'), {
    recursive: true,
  });
  writeFileSync(join(root, 'fake-postgres.mjs'), fakePostgres(tables, refusal));
  const preload = join(root, 'preload.mjs');
  writeFileSync(
    preload,
    `import { registerHooks } from 'node:module';
const tables = ${JSON.stringify(tables)};
const closed = ${isClosed ? JSON.stringify(Object.keys(tables)) : '[]'};
globalThis.fetch = async (url) => {
  const table = new URL(url).pathname.split('/').at(-1);
  if (closed.includes(table))
    return Response.json({ code: '42501', message: 'permission denied for table ' + table }, { status: 401 });
  return Response.json(tables[table] ?? []);
};
registerHooks({
  resolve: (name, context, next) =>
    name === 'postgres'
      ? next(new URL('fake-postgres.mjs', import.meta.url).href, context)
      : next(name.startsWith('../../src/') ? new URL(name.slice(6), ${JSON.stringify(REPO.href)}).href : name, context),
});
`,
  );
  execFileSync(
    process.execPath,
    [
      '--experimental-strip-types',
      '--import',
      new URL('scripts/node/ts-resolve.mjs', REPO).href,
      '--import',
      pathToFileURL(preload).href,
      join(root, 'scripts', 'publish', 'publish-map.mjs'),
      ...(force ? ['--force'] : []),
    ],
    {
      env: {
        ...process.env,
        SUPABASE_URL: 'https://db.invalid',
        SUPABASE_PUBLISHABLE_KEY: 'pk',
        PUBLISH_DATABASE_URL: reader ? READER_ADDRESS : '',
      },
      stdio: 'pipe',
    },
  );
  return { root, data: join(root, 'public', 'data') };
}
