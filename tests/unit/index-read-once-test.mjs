// The published index read once a load (src/features/routes/published/fetch-index.ts and
// parse-index.ts). On a return visit the map opens framed on the copy kept from the last visit
// (openingIndex), and the network's answer is most often that same file: it is that copy,
// not a second read and validation of it. A file of rows this app reads whole is validated once,
// not row by row and then whole. The results are the same as reading each answer on its own.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/index-read-once-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { indexDirectionSchema } from '../../src/features/routes/published/index-schema.ts';
import { MAP_FILE_SCHEMA, MAP_FILE_URL } from '../../src/features/routes/published/map-file.ts';
import { parseIndex } from '../../src/features/routes/published/parse-index.ts';
import { cacheStorageMapFiles } from '../../src/features/routes/map/map-file-store.ts';

/** The directions of the index the public map opens on (openingIndex), null with none. */
const directionsOf = (index) => index?.directions ?? null;

const text = readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8');
const published = JSON.parse(text);

let n = 0;
/** A fresh copy of the reader, since it keeps its load. */
const fresh = async () => {
  const reader = await import(`../../src/features/routes/published/fetch-index.ts?once=${n++}`);
  reader.setMapFileStore(cacheStorageMapFiles);
  return reader;
};

/** The network answers `body` for the index, once `gate` settles. */
const network = (body, gate = Promise.resolve()) => {
  globalThis.fetch = async (url) => {
    await gate;
    return String(url) === MAP_FILE_URL
      ? new Response(body, { headers: { 'content-type': 'application/json' } })
      : new Response('not here', { status: 404 });
  };
};

/** The worker's store holding `body` for the index, once `gate` settles. */
const kept = (body, gate = Promise.resolve()) => {
  globalThis.caches = {
    match: async (url, { cacheName }) => {
      await gate;
      return cacheName === 'map-file' && url === MAP_FILE_URL ? new Response(body) : undefined;
    },
  };
};

/** How many times `run` parses text of `body`'s length as JSON. */
async function parsesOf(body, run) {
  const parse = JSON.parse;
  let count = 0;
  JSON.parse = (s, ...rest) => {
    if (typeof s === 'string' && s.length === body.length) count += 1;
    return parse(s, ...rest);
  };
  try {
    await run();
  } finally {
    JSON.parse = parse;
  }
  return count;
}

/** The index as a page with no copy kept reads it. */
async function readAlone() {
  delete globalThis.caches;
  network(text);
  return (await fresh()).fetchIndex();
}

test('the committed index reads the same as a kept copy and as the network answer', () => {
  const asKept = parseIndex(published, MAP_FILE_URL, MAP_FILE_SCHEMA);
  const asAnswered = parseIndex(published, MAP_FILE_URL, MAP_FILE_SCHEMA, 'skip');
  assert.deepEqual(asKept, asAnswered);
  assert.equal(asAnswered.skipped, 0);
  assert.equal(asAnswered.directions.length, published.variants.length, 'every direction');
});

test('a file this app reads whole is validated whole, not row by row first', () => {
  const rowCheck = indexDirectionSchema.safeParse;
  let rowsChecked = 0;
  indexDirectionSchema.safeParse = (...args) => {
    rowsChecked += 1;
    return rowCheck.apply(indexDirectionSchema, args);
  };
  try {
    parseIndex(published, MAP_FILE_URL, MAP_FILE_SCHEMA, 'skip');
    assert.equal(rowsChecked, 0);
    // One row it cannot read: read row by row, that row left out.
    const [first, ...rest] = published.variants;
    const odd = { ...first, route: { ...first.route, mode: 'hovercraft' } };
    const file = parseIndex(
      { ...published, variants: [odd, ...rest] },
      MAP_FILE_URL,
      MAP_FILE_SCHEMA,
      'skip',
    );
    assert.equal(rowsChecked, published.variants.length);
    assert.equal(file.directions.length, published.variants.length - 1);
  } finally {
    indexDirectionSchema.safeParse = rowCheck;
  }
});

test('a return visit: the answer that is the kept copy is that copy, read once', async () => {
  const alone = await readAlone();
  let answer;
  network(text, new Promise((done) => (answer = done)));
  kept(text);
  try {
    const reader = await fresh();
    const loading = reader.fetchIndex();
    const framing = await reader.openingIndex().then(directionsOf);
    answer();
    const file = await loading;
    assert.equal(file.directions, framing, 'the same read, not a second');
    assert.deepEqual(file, alone);
    assert.equal(reader.indexIsStale(), false);
  } finally {
    delete globalThis.caches;
  }
});

test('an answer that differs from the kept copy is read on its own', async () => {
  const newer = JSON.stringify({ ...published, published_at: '2099-01-01T00:00:00Z' });
  let answer;
  network(newer, new Promise((done) => (answer = done)));
  kept(text);
  try {
    const reader = await fresh();
    const loading = reader.fetchIndex();
    const framing = await reader.openingIndex().then(directionsOf);
    answer();
    const file = await loading;
    assert.notEqual(file.directions, framing);
    assert.equal(file.publishedAt, '2099-01-01T00:00:00Z');
    assert.deepEqual(framing, (await readAlone()).directions);
  } finally {
    delete globalThis.caches;
  }
});

test("index.html's request: the answer that is the kept copy is that copy too", async () => {
  let answer;
  const early = new Promise((done) => (answer = done)).then(() => {
    const res = new Response(text, { headers: { 'content-type': 'application/json' } });
    return { res, body: res.clone().json() };
  });
  globalThis.__paraMapFile = early;
  globalThis.fetch = async () => {
    throw new Error('asked again');
  };
  kept(text);
  try {
    const reader = await fresh();
    const loading = reader.fetchIndex();
    const framing = await reader.openingIndex().then(directionsOf);
    answer();
    const file = await loading;
    assert.equal(file.directions, framing, 'the same read, not a second');
    assert.deepEqual(file, await readAlone());
  } finally {
    delete globalThis.caches;
    delete globalThis.__paraMapFile;
  }
});

test('a kept copy that comes after the answer is not read at all', async () => {
  let open;
  network(text);
  kept(text, new Promise((done) => (open = done)));
  try {
    const parses = await parsesOf(text, async () => {
      const reader = await fresh();
      const loading = reader.fetchIndex();
      const framing = reader.openingIndex().then(directionsOf);
      const file = await loading;
      open();
      assert.equal(await framing, file.directions);
    });
    assert.equal(parses, 1, 'the answer alone');
  } finally {
    delete globalThis.caches;
  }
});

test('a return visit parses the kept text once, and the same answer not at all', async () => {
  let answer;
  network(text, new Promise((done) => (answer = done)));
  kept(text);
  try {
    const parses = await parsesOf(text, async () => {
      const reader = await fresh();
      const loading = reader.fetchIndex();
      await reader.openingIndex().then(directionsOf);
      answer();
      await loading;
    });
    // The kept copy's text is parsed for the framing; the answer, the same text, is not parsed.
    assert.equal(parses, 1);
  } finally {
    delete globalThis.caches;
  }
});
