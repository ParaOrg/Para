// The publish reads the map as publish_reader once PUBLISH_DATABASE_URL is set, and with the
// publishable key until then (scripts/publish/read-database.mjs, read-postgres.mjs). Either way the
// files are the same, and a read that is refused or comes back empty publishes nothing.
//
// The database here is made up. The SQL itself, against what the REST API answers, is
// supabase/verify/close-map-reads.sh's and tests/e2e/review-publication-test.mjs's.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/publish-reader-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { MAP_COLUMNS } from '../../scripts/publish/map-columns.mjs';
import {
  READER_SQL,
  postgresReader,
  readerLeaks,
  readerOptions,
} from '../../scripts/publish/read-postgres.mjs';
import { runPublish, tablesOf } from './fixtures/run-publish.mjs';
import { good } from './fixtures/small-map.mjs';

const POOLER = 'postgresql://publish_reader.ref:hunter%252@pooler.example:5432/postgres';

/** The rows of a small map with one drawn direction. */
function smallTables() {
  const map = good();
  map.variants[0].confidence = 'drawn';
  return tablesOf(map);
}

/** Every file under a folder, as path → text. */
const filesIn = (dir) =>
  Object.fromEntries(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .sort()
      .map((path) => [path.slice(dir.length), readFileSync(path, 'utf8')]),
  );

/** Publishes, runs `check` on the folder, and deletes it. */
function published(tables, options, check) {
  const run = runPublish(tables, options);
  try {
    check(run);
  } finally {
    rmSync(run.root, { recursive: true, force: true });
  }
}

/** What the publish said when it stopped. */
function stopped(tables, options) {
  try {
    rmSync(runPublish(tables, options).root, { recursive: true, force: true });
  } catch (e) {
    return String(e.stderr);
  }
  return assert.fail('the publish went through');
}

test('the same rows give the same files, byte for byte, whichever way they are read', () => {
  const tables = smallTables();
  published(tables, {}, ({ root, data }) => {
    const before = filesIn(data);
    assert.ok(Object.keys(before).length > 5, 'the indexes and the line file');
    // The database closed to the publishable key, as it is once close_map_reads is applied.
    runPublish(tables, { reader: true, isClosed: true, root });
    assert.deepEqual(filesIn(data), before);
  });
});

test('with the secret set, a database that refuses publish_reader stops the publish: no second way', () => {
  const tables = smallTables();
  published(tables, {}, ({ root, data }) => {
    const before = filesIn(data);
    const refusal = { message: 'password authentication failed: hunter%2', code: '28P01' };
    const said = stopped(tables, { reader: true, refusal, root });
    assert.match(said, /did not answer publish_reader: password authentication failed.*28P01/);
    assert.doesNotMatch(said, /hunter/);
    assert.deepEqual(filesIn(data), before);
  });
});

test('without the secret, a database closed to the publishable key stops it and names the secret', () => {
  const tables = smallTables();
  published(tables, {}, ({ root, data }) => {
    const before = filesIn(data);
    const said = stopped(tables, { isClosed: true, root });
    assert.match(said, /HTTP 401/);
    assert.match(said, /Set PUBLISH_DATABASE_URL/);
    assert.deepEqual(filesIn(data), before);
  });
});

test('no direction, no hotspot or no link at all is never published, not even with --force', () => {
  for (const table of ['route_variant', 'stop', 'route_stop']) {
    const tables = { ...smallTables(), [table]: [] };
    for (const reader of [true, false]) {
      const said = stopped(tables, { reader, force: true });
      assert.match(said, new RegExp(`FAIL {2}${table}: the database gave no row`));
    }
  }
});

test('the reader is always asked over a connection checked against Supabase, as publish_reader', () => {
  for (const address of [POOLER, `${POOLER}?sslmode=disable`, `${POOLER}?ssl=false`]) {
    const { ssl, username, password, host, port } = readerOptions(address);
    assert.equal(ssl.rejectUnauthorized, true);
    assert.match(ssl.ca, /BEGIN CERTIFICATE/);
    assert.deepEqual(
      [username, password, host, port],
      ['publish_reader.ref', 'hunter%2', 'pooler.example', 5432],
    );
  }
});

test('an address that is not publish_reader’s is refused, and never quoted', () => {
  const wrong = [
    ['postgresql://postgres.ref:hunter2@pooler.example:5432/postgres', /signs in as another user/],
    ['postgresql://publish_reader_2:hunter2@pooler.example/postgres', /signs in as another user/],
    ['postgresql://publish_reader.ref:hunter2%@pooler.example/postgres', /not an address/],
    ['postgresql://publish_reader.ref@pooler.example/hunter2', /not an address/],
    ['https://publish_reader.ref:hunter2@pooler.example', /not an address/],
    ['hunter2', /not an address/],
  ];
  for (const [address, why] of wrong) {
    assert.throws(
      () => readerOptions(address),
      (e) => why.test(e.message) && !`${e.stack} ${JSON.stringify(e)}`.includes('hunter2'),
      address,
    );
  }
});

test('a server without encryption is sent neither the login nor the password', async () => {
  const heard = [];
  const server = createServer((socket) => {
    socket.on('error', () => {});
    socket.on('data', (bytes) => {
      heard.push(bytes);
      socket.write('N');
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();
  try {
    const reader = postgresReader({ ...readerOptions(POOLER), host: '127.0.0.1', port });
    await assert.rejects(reader.tables(), /did not answer publish_reader.*SSL/);
    assert.ok(heard.length > 0);
    assert.ok(
      heard.every((bytes) => bytes.length === 8),
      'only ever the request for encryption',
    );
  } finally {
    server.close();
  }
});

test('the reader may read the map’s columns; one column more, or any write, stops the publish', () => {
  const who = { name: 'publish_reader', sees_all: false };
  const rights = Object.entries(MAP_COLUMNS).flatMap(([table, columns]) =>
    columns.map((column) => ({ name: `public.${table}`, column, writes: false })),
  );
  assert.deepEqual(readerLeaks({ who, rights }), []);
  const more = [
    { name: 'public.route', column: 'owner_id', writes: false },
    { name: 'public.contributor', column: 'phone', writes: false },
    { name: 'private.stop', column: 'id', writes: false },
    { name: 'public.stop', column: 'id', writes: true },
  ];
  assert.deepEqual(
    readerLeaks({ who, rights: [...rights, ...more] }).map((l) => l.split(':')[0]),
    ['public.route.owner_id', 'public.contributor.phone', 'private.stop.id', 'public.stop'],
  );
  assert.equal(readerLeaks({ who: { ...who, sees_all: true }, rights }).length, 1);
  assert.equal(readerLeaks({ who: { ...who, name: 'postgres' }, rights }).length, 1);
});

test('no read asks for a column of who made or saved a row', () => {
  for (const text of Object.values(READER_SQL))
    assert.doesNotMatch(text, /owner|_by\b|editor|control_points|segments|\*/);
});
