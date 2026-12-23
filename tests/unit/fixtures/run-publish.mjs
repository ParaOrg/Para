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

/** The folder public/data/ of a publish of these tables; every other table answers with no row. */
export function runPublish(tables) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'publish-run-')));
  mkdirSync(join(root, 'scripts'));
  cpSync(fileURLToPath(new URL('scripts/publish', REPO)), join(root, 'scripts', 'publish'), {
    recursive: true,
  });
  const preload = join(root, 'preload.mjs');
  writeFileSync(
    preload,
    `import { registerHooks } from 'node:module';
const tables = ${JSON.stringify(tables)};
globalThis.fetch = async (url) => Response.json(tables[new URL(url).pathname.split('/').at(-1)] ?? []);
registerHooks({
  resolve: (name, context, next) =>
    next(name.startsWith('../../src/') ? new URL(name.slice(6), ${JSON.stringify(REPO.href)}).href : name, context),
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
    ],
    {
      env: { ...process.env, SUPABASE_URL: 'https://db.invalid', SUPABASE_PUBLISHABLE_KEY: 'pk' },
      stdio: 'pipe',
    },
  );
  return { root, data: join(root, 'public', 'data') };
}
