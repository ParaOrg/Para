// The public map's file reader (src/features/routes/published/map-file.ts) against files of
// every shape it can meet, served by a fake fetch.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-file-test.mjs
//
// Why this exists: an installed app keeps its code for months and fetches
// whatever its path serves. This proves it reads today's index
// (/data/index.v6.json, schema 6: the train lines, the ferry, the loops and the EDSA Carousel in) with each direction's overview as its line until the full line
// is read from /data/lines/, ignores fields it does not know, and refuses a
// shape it does not know with the message the banner shows — instead of
// drawing nonsense or a blank map. Shape 1 was the one file, /data/map.json,
// no longer written (ADR 0014, stage 0);
// shape 2, /data/index.json, the same without any line, and shape 3,
// /data/index.v3.json, without the ferry, and shape 4, /data/index.v4.json, without
// the loops, each for a month.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

let n = 0;
/** A fresh copy of the module, since it caches the first successful load. */
import * as contract from '../../src/features/routes/published/map-file.ts';
import { cacheStorageMapFiles } from '../../src/features/routes/map/map-file-store.ts';

/** The directions of the index the public map opens on (openingIndex), null with none. */
const directionsOf = (index) => index?.directions ?? null;

/** The two fetchers afresh (their module-level state with them), with the contract's names beside. */
const fresh = async () => {
  const k = n++;
  const index = await import(`../../src/features/routes/published/fetch-index.ts?case=${k}`);
  // The pages give the reader their Cache Storage (src/app/*/main.tsx): here a stand-in for it.
  index.setMapFileStore(cacheStorageMapFiles);
  return {
    ...contract,
    ...index,
    ...(await import(`../../src/features/routes/published/fetch-line.ts?case=${k}`)),
  };
};

const base = {
  schema: 6,
  published_at: '2026-09-29T11:33:22Z',
  variants: [],
  stops: [],
  links: [],
};
const line = {
  type: 'LineString',
  coordinates: [
    [121, 14.7],
    [121.001, 14.701],
    [121.002, 14.7],
  ],
};
const overview = {
  type: 'LineString',
  coordinates: [
    [121, 14.7],
    [121.002, 14.7],
  ],
};
const direction = {
  id: 'd1',
  route_id: 'r1',
  direction_name: 'A → B',
  origin_terminal: null,
  destination_terminal: null,
  reversed: false,
  confidence: 'drawn',
  overview,
  route: {
    id: 'r1',
    signboard: null,
    long_name: null,
    mode: 'jeepney',
    fare_note: null,
    head_stop_id: 'h1',
    tail_stop_id: 'h2',
    via: null,
    name: 'A – B',
  },
};
/** A hotspot as the index carries one: the terminal the fixture direction leaves from. */
const hotspot = {
  id: 'h1',
  name: 'A',
  informal: null,
  aliases: [],
  kind: 'terminal',
  point: { type: 'Point', coordinates: [121, 14.7] },
  area: null,
  note: null,
  created_at: '2026-09-29T00:00:00Z',
};

/** Serve by path: `{ '/data/index.v6.json': body }`; a string body is sent as it is. */
function serve(files, { status = 200, headers = {} } = {}) {
  globalThis.fetch = async (url) => {
    const body = files[String(url)];
    if (body === undefined) return new Response('not here', { status: 404 });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json', ...headers },
    });
  };
}
const index = (body, opts) => serve({ '/data/index.v6.json': body }, opts);

test("today's index, schema 6, loads", async () => {
  index(base);
  const { fetchIndex, MAP_FILE_SCHEMA } = await fresh();
  assert.equal(MAP_FILE_SCHEMA, 6);
  assert.equal((await fetchIndex()).schema, 6);
});

test("a direction's overview is its line until the full line is read", async () => {
  serve({
    '/data/index.v6.json': { ...base, variants: [direction] },
    '/data/lines/d1.json': { schema: 2, id: 'd1', shape: line },
  });
  const { fetchIndex, fetchLine } = await fresh();
  const [v] = (await fetchIndex()).directions;
  assert.deepEqual(v.shape, overview);
  assert.equal('overview' in v, false);
  assert.deepEqual(await fetchLine('d1'), line);
});

test("a line file that is not that direction's is refused, and a failed line is asked again", async () => {
  serve({ '/data/lines/d1.json': { schema: 2, id: 'd2', shape: line } });
  const { fetchLine } = await fresh();
  await assert.rejects(fetchLine('d1'), {
    message: "/data/lines/d1.json is not that direction's line",
  });
  serve({ '/data/lines/d1.json': { schema: 2, id: 'd1', shape: line } });
  assert.deepEqual(await fetchLine('d1'), line);
});

// The cheap-phone plan, step 13, 2026-10-05: a line file may carry its
// direction's orange stretches and their key (src/features/routes/model/line-pass.ts).
// The line read is the same object either way; the stretches are kept
// under it, and a file without them, or with them unreadable, keeps none.
test("step 13: a line file's orange stretches are kept under the line it brings; the line is read as before", async () => {
  const { passBoxes, linePass } = await import('../../src/features/routes/model/line-pass.ts');
  const { publishedStretches } = await import('../../src/features/routes/model/published-pass.ts');
  // A jeep's hintuan on the line's middle point.
  const [x, y] = line.coordinates[1];
  const d = 0.0001;
  const stops = [
    {
      id: 'h',
      kind: 'hintuan',
      area: {
        type: 'Polygon',
        coordinates: [
          [
            [x - d, y - d],
            [x + d, y - d],
            [x + d, y + d],
            [x - d, y + d],
            [x - d, y - d],
          ],
        ],
      },
    },
  ];
  const boxes = passBoxes(stops);
  const row = { ...direction, route: { ...direction.route, mode: 'jeepney' } };
  const { pass, passKey } = linePass({ ...row, shape: line }, boxes);
  assert.ok(pass.length > 0);
  // Made-up stretches under the true key: what comes back is the file's own, not a walk.
  const theirs = [
    [
      [121, 14.7],
      [121.0001, 14.7],
    ],
  ];
  serve({
    '/data/lines/d1.json': { schema: 2, id: 'd1', shape: line, pass: theirs, passKey },
    '/data/lines/d2.json': { schema: 2, id: 'd2', shape: line },
    '/data/lines/d3.json': { schema: 2, id: 'd3', shape: line, pass: 'stretches', passKey },
  });
  const { fetchLine } = await fresh();
  for (const id of ['d1', 'd2', 'd3'])
    assert.deepStrictEqual(await fetchLine(id), line, `${id}: the line, and only the line`);
  const with1 = { ...row, shape: await fetchLine('d1') };
  assert.deepStrictEqual(
    publishedStretches(with1, boxes).map((f) => f.geometry.coordinates),
    theirs,
  );
  assert.equal(
    publishedStretches({ ...row, id: 'd2', shape: await fetchLine('d2') }, boxes),
    null,
    'no stretches in the file',
  );
  assert.equal(
    publishedStretches({ ...row, id: 'd3', shape: await fetchLine('d3') }, boxes),
    null,
    'stretches it cannot read',
  );
  // Another index's hintuans: not taken.
  assert.equal(publishedStretches(with1, passBoxes([{ ...stops[0], id: 'h2' }])), null);
});

test('fields the app does not know are ignored, not a new shape', async () => {
  index({ ...base, fares: [{ from: 'Tala', to: 'SM Fairview', pesos: 13 }], terminals: [] });
  const { fetchIndex } = await fresh();
  const file = await fetchIndex();
  assert.deepEqual(file.directions, []);
  assert.equal(file.fares.length, 1);
});

test("a direction's lane side reads as laneSide; absent, or any value but ±1, it has none", async () => {
  index({
    ...base,
    variants: [
      { ...direction, id: 'd1', lane_side: -1 },
      { ...direction, id: 'd2', lane_side: 1 },
      { ...direction, id: 'd3' },
      { ...direction, id: 'd4', lane_side: 2 },
      { ...direction, id: 'd5', lane_side: 'left' },
    ],
  });
  const { fetchIndex } = await fresh();
  const { directions } = await fetchIndex();
  assert.deepEqual(
    directions.map((v) => v.laneSide),
    [-1, 1, undefined, undefined, undefined],
  );
  // No key at all, so a row without a side is the direction it always was.
  assert.ok(directions.slice(2).every((v) => !('laneSide' in v)));
});

// zod/mini carries no locale, so the message is terse; the path says which row and field.
test('a row the app cannot read is refused, saying which, and no stored copy stands in', async () => {
  index({ ...base, variants: [{ ...direction, reversed: 'yes' }] });
  const { fetchIndex } = await fresh();
  await assert.rejects(fetchIndex(), {
    message:
      '/data/index.v6.json has a row this app cannot read: variants.0.reversed Invalid input',
  });
});

test('a stored copy with a row the app cannot read is passed over for the next one', async () => {
  index(base, { status: 503 });
  const store = {
    '/data/index.v6.json': { ...base, stops: [{ ...hotspot, kind: 'bus stop' }] },
    '/data/index.v4.json': { ...base, schema: 4, stops: [{ ...hotspot, kind: 'bus stop' }] },
    '/data/index.v3.json': { ...base, schema: 3, published_at: 'the v3 copy', stops: [hotspot] },
  };
  globalThis.caches = {
    match: async (url, { cacheName }) =>
      cacheName === 'map-file' && store[url] ? json(store[url]) : undefined,
  };
  try {
    const a = await fresh();
    const file = await a.fetchIndex();
    assert.equal(file.publishedAt, 'the v3 copy');
    assert.deepEqual(
      file.hotspots.map((h) => h.id),
      ['h1'],
    );
    assert.equal(a.indexIsStale(), true);
  } finally {
    delete globalThis.caches;
  }
});

test('a line file whose shape is not a line string reads as no line, as before', async () => {
  serve({
    '/data/lines/d1.json': { schema: 2, id: 'd1', shape: { type: 'Point', coordinates: [1, 2] } },
  });
  const { fetchLine } = await fresh();
  assert.equal(await fetchLine('d1'), null);
});

test('a shape this app does not know (schema 7) is refused with the banner message', async () => {
  index({ ...base, schema: 7 });
  const { fetchIndex, MAP_FILE_TOO_NEW } = await fresh();
  await assert.rejects(fetchIndex(), { message: MAP_FILE_TOO_NEW });
});

test("an older shape at the index's path is not the index", async () => {
  index({ ...base, schema: 1 });
  const { fetchIndex } = await fresh();
  await assert.rejects(fetchIndex(), { message: '/data/index.v6.json is shape 1, not the index' });
  index({ ...base, schema: 2 });
  await assert.rejects((await fresh()).fetchIndex(), {
    message: '/data/index.v6.json is shape 2, not the index',
  });
  index({ ...base, schema: 3 });
  await assert.rejects((await fresh()).fetchIndex(), {
    message: '/data/index.v6.json is shape 3, not the index',
  });
  index({ ...base, schema: 4 });
  await assert.rejects((await fresh()).fetchIndex(), {
    message: '/data/index.v6.json is shape 4, not the index',
  });
  index({ ...base, schema: 5 });
  await assert.rejects((await fresh()).fetchIndex(), {
    message: '/data/index.v6.json is shape 5, not the index',
  });
});

test('something that is not a map is that error, whatever number it carries', async () => {
  index({ schema: 7, hello: 'world' });
  const { fetchIndex } = await fresh();
  await assert.rejects(fetchIndex(), { message: '/data/index.v6.json is not a published map' });
});

test('a failed answer is an HTTP error', async () => {
  index('gone', { status: 503 });
  const { fetchIndex } = await fresh();
  await assert.rejects(fetchIndex(), { message: '/data/index.v6.json: HTTP 503' });
});

test('a failure is not cached: the next load asks again', async () => {
  index('gone', { status: 503 });
  const { fetchIndex } = await fresh();
  await assert.rejects(fetchIndex());
  index(base);
  assert.equal((await fetchIndex()).schema, 6);
});

test('the stored-copy header marks the load stale; a network answer does not', async () => {
  index(base, { headers: { 'x-para-served-from': 'cache' } });
  const a = await fresh();
  await a.fetchIndex();
  assert.equal(a.indexIsStale(), true);
  index(base);
  const b = await fresh();
  await b.fetchIndex();
  assert.equal(b.indexIsStale(), false);
});

// The cheap-phone plan, step 20 (2026-10-04): index.html's own script asks
// for the file as the page is read (scripts/node/vite-plugins/map-file-early.ts)
// and leaves the answer under EARLY_MAP_FILE, the body read from a copy. This is that
// script's promise, made the way it makes it.
const pageAsked = (res) => {
  const q = Promise.resolve(res).then((r) => ({
    res: r,
    body: r.ok
      ? r
          .clone()
          .json()
          .catch(() => {})
      : null,
  }));
  q.catch(() => {});
  return q;
};
const json = (body, { status = 200, headers = {} } = {}) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
/** A fetch that serves `files` (serve's) and counts what it is asked. */
const counted = (files) => {
  const asked = [];
  serve(files);
  const served = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    asked.push(String(url));
    return served(url, init);
  };
  return asked;
};

test("step 20: index.html's request is the one read, taken once; after a failure the page asks itself", async () => {
  const asked = counted({ '/data/index.v6.json': { ...base, published_at: 'from the page' } });
  globalThis.__paraMapFile = pageAsked(json({ ...base, published_at: 'from index.html' }));
  try {
    const a = await fresh();
    assert.equal((await a.fetchIndex()).publishedAt, 'from index.html');
    assert.deepEqual(asked, [], 'no second request');
    assert.equal('__paraMapFile' in globalThis, false, 'taken off the page');
    assert.equal(
      (await a.fetchIndex()).publishedAt,
      'from index.html',
      'kept, as a load from the page is',
    );

    // A failed one: the next load asks the network itself, never the same answer again.
    globalThis.__paraMapFile = pageAsked(json('gone', { status: 503 }));
    const b = await fresh();
    await assert.rejects(b.fetchIndex(), { message: '/data/index.v6.json: HTTP 503' });
    assert.equal((await b.fetchIndex()).publishedAt, 'from the page');
    assert.deepEqual(asked, ['/data/index.v6.json']);
  } finally {
    delete globalThis.__paraMapFile;
  }
});

test("step 20: a request of index.html's that failed (no network as the page was read) is asked again by the page", async () => {
  const asked = counted({ '/data/index.v6.json': base });
  globalThis.__paraMapFile = pageAsked(Promise.reject(new TypeError('Failed to fetch')));
  try {
    const { fetchIndex } = await fresh();
    assert.equal((await fetchIndex()).schema, 6);
    assert.deepEqual(asked, ['/data/index.v6.json']);
  } finally {
    delete globalThis.__paraMapFile;
  }
  // Failed again here, nothing stored: the network's error, as before.
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  globalThis.__paraMapFile = pageAsked(Promise.reject(new TypeError('Failed to fetch')));
  try {
    await assert.rejects((await fresh()).fetchIndex(), { message: 'Failed to fetch' });
  } finally {
    delete globalThis.__paraMapFile;
  }
});

test("step 20: index.html's answer is read as the page's own was: an error, the page in place of the file, a stored copy, the worker's stamp", async () => {
  const asked = counted({});
  const stored = { '/data/index.v6.json': { ...base, published_at: '2026-09-30T00:00:00Z' } };
  try {
    // A server's error: the error, and with a copy in store, the copy, marked stale.
    globalThis.__paraMapFile = pageAsked(json('gone', { status: 503 }));
    await assert.rejects((await fresh()).fetchIndex(), {
      message: '/data/index.v6.json: HTTP 503',
    });
    globalThis.caches = {
      match: async (url, { cacheName }) =>
        cacheName === 'map-file' && stored[url] ? json(stored[url]) : undefined,
    };
    globalThis.__paraMapFile = pageAsked(json('gone', { status: 503 }));
    const a = await fresh();
    assert.equal((await a.fetchIndex()).publishedAt, '2026-09-30T00:00:00Z');
    assert.equal(a.indexIsStale(), true);
    // The page itself, 200, in place of a missing file: not JSON, so the copy.
    globalThis.__paraMapFile = pageAsked(
      new Response('<!doctype html><title>Para</title>', {
        headers: { 'content-type': 'text/html' },
      }),
    );
    const b = await fresh();
    assert.equal((await b.fetchIndex()).publishedAt, '2026-09-30T00:00:00Z');
    assert.equal(b.indexIsStale(), true);
    delete globalThis.caches;
    globalThis.__paraMapFile = pageAsked(
      new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }),
    );
    await assert.rejects((await fresh()).fetchIndex(), {
      message: '/data/index.v6.json: not JSON',
    });
    // Served by the worker from its store: stale; from the network: not.
    globalThis.__paraMapFile = pageAsked(
      json(base, { headers: { 'x-para-served-from': 'cache' } }),
    );
    const c = await fresh();
    await c.fetchIndex();
    assert.equal(c.indexIsStale(), true);
    globalThis.__paraMapFile = pageAsked(json(base));
    const d = await fresh();
    await d.fetchIndex();
    assert.equal(d.indexIsStale(), false);
    // A shape this app does not know: the banner's message, as before.
    globalThis.__paraMapFile = pageAsked(json({ ...base, schema: 7 }));
    const { fetchIndex, MAP_FILE_TOO_NEW } = await fresh();
    await assert.rejects(fetchIndex(), { message: MAP_FILE_TOO_NEW });
    // An ok answer handed over without its body read: read here.
    globalThis.__paraMapFile = Promise.resolve({
      res: json({ ...base, published_at: 'read here' }),
      body: null,
    });
    assert.equal((await (await fresh()).fetchIndex()).publishedAt, 'read here');
    assert.deepEqual(asked, [], 'never asked the network again');
  } finally {
    delete globalThis.caches;
    delete globalThis.__paraMapFile;
  }
});

// The owner's Q1 (2026-10-04): the public map opens framed on the routes
// (MapView's `openOn`), asked for as the map is made. The map file's when
// its load has ended by then, read from nothing else; the copy the worker
// kept on an earlier visit while it is on its way, read only then; none with
// neither.
const kept = {
  ...base,
  published_at: '2026-09-30T00:00:00Z',
  variants: [
    {
      ...direction,
      id: 'kept',
      overview: {
        type: 'LineString',
        coordinates: [
          [121.1, 14.6],
          [121.2, 14.65],
        ],
      },
    },
  ],
};
/** A worker's store holding `stored` by path, counting what it is asked; `gate` holds each answer back until it settles. */
const store = (stored, gate = Promise.resolve()) => {
  const asked = [];
  globalThis.caches = {
    match: async (url, { cacheName }) => {
      asked.push(url);
      await gate;
      return cacheName === 'map-file' && stored[url] ? json(stored[url]) : undefined;
    },
  };
  return asked;
};

test("Q1: the framing is the map file's once its load has ended, and the kept copy is not read for it", async () => {
  index({ ...base, variants: [direction] });
  const asked = store({ '/data/index.v6.json': kept });
  try {
    const { fetchIndex, openingIndex } = await fresh();
    const file = await fetchIndex();
    assert.deepEqual(await openingIndex().then(directionsOf), file.directions);
    assert.deepEqual(asked, [], 'the store not asked');
  } finally {
    delete globalThis.caches;
  }
});

test('Q1: while the file is on its way, the copy kept from an earlier visit frames the opening', async () => {
  globalThis.fetch = () => new Promise(() => {});
  const asked = store({ '/data/index.v6.json': kept });
  try {
    const a = await fresh();
    void a.fetchIndex();
    assert.deepEqual(
      (await a.openingIndex().then(directionsOf)).map((v) => v.id),
      ['kept'],
    );
    assert.deepEqual(asked, ['/data/index.v6.json']);
    // Before any load at all, the same; with nothing kept and no load, nothing.
    assert.deepEqual(
      (await (await fresh()).openingIndex().then(directionsOf)).map((v) => v.id),
      ['kept'],
    );
    store({});
    assert.equal(await (await fresh()).openingIndex().then(directionsOf), null);
  } finally {
    delete globalThis.caches;
  }
});

test('Q1: with no copy kept, the file on its way once it comes (MapView waits a second at most); none if it fails', async () => {
  let arrive;
  globalThis.fetch = () =>
    new Promise((done) => {
      arrive = () => done(json({ ...base, variants: [direction] }));
    });
  store({});
  try {
    const a = await fresh();
    void a.fetchIndex();
    let framing = null;
    const opening = a
      .openingIndex()
      .then(directionsOf)
      .then((v) => (framing = v));
    await new Promise((done) => setTimeout(done, 10));
    assert.equal(framing, null, 'still waiting for the file');
    arrive();
    await opening;
    assert.deepEqual(
      framing.map((v) => v.id),
      ['d1'],
    );
    // No worker's store at all: the same.
    delete globalThis.caches;
    const b = await fresh();
    void b.fetchIndex();
    const later = b.openingIndex().then(directionsOf);
    arrive();
    assert.deepEqual(
      (await later).map((v) => v.id),
      ['d1'],
    );
    // The file failing, nothing kept: nothing to open on.
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    const c = await fresh();
    c.fetchIndex().catch(() => {});
    assert.equal(await c.openingIndex().then(directionsOf), null);
  } finally {
    delete globalThis.caches;
  }
});

test('Q1: a file that comes while the kept copy is read is the one opened on', async () => {
  let arrive;
  globalThis.fetch = () =>
    new Promise((done) => {
      arrive = () => done(json({ ...base, variants: [direction] }));
    });
  let open;
  store({ '/data/index.v6.json': kept }, new Promise((done) => (open = done)));
  try {
    const { fetchIndex, openingIndex } = await fresh();
    const loading = fetchIndex();
    const framing = openingIndex().then(directionsOf);
    await new Promise((done) => setTimeout(done, 0));
    arrive();
    await loading;
    open();
    assert.deepEqual(
      (await framing).map((v) => v.id),
      ['d1'],
    );
  } finally {
    delete globalThis.caches;
  }
});

test('Q1: a load that failed, with no copy kept, opens on nothing; the next load is asked for again', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  const { fetchIndex, openingIndex } = await fresh();
  await assert.rejects(fetchIndex(), { message: 'Failed to fetch' });
  assert.equal(await openingIndex().then(directionsOf), null);
  index({ ...base, variants: [direction] });
  await fetchIndex();
  assert.deepEqual(
    (await openingIndex().then(directionsOf)).map((v) => v.id),
    ['d1'],
  );
});

// The committed files, as the publish wrote them.
const data = new URL('../../public/data/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, data), 'utf8'));
const lineFiles = readdirSync(new URL('lines/', data)).filter((f) => f.endsWith('.json'));

test('the committed index parses with its schema, every line file with its own, inside a budget', async () => {
  const { indexSchema } = await import('../../src/features/routes/published/index-schema.ts');
  const { lineFileSchema } =
    await import('../../src/features/routes/published/line-file-schema.ts');
  const raw = read('index.v6.json');
  const parsed = indexSchema.parse(raw);
  // The fastest of three rounds: a busy machine (a build beside the tests) slows a round, not the
  // parse, and failed this once at 98.8 ms where it takes well under 50 alone.
  const took = Math.min(
    ...[0, 1, 2].map(() => {
      const started = performance.now();
      indexSchema.parse(raw);
      return performance.now() - started;
    }),
  );
  assert.equal(parsed.directions.length, raw.variants.length);
  assert.equal(parsed.hotspots.length, raw.stops.length);
  assert.ok(took < 50, `parsing the committed index took ${took.toFixed(1)} ms`);
  for (const f of lineFiles)
    assert.equal(lineFileSchema.parse(read(`lines/${f}`)).id, f.replace(/.json$/, ''));
});

test('the committed index and every line beside it are files this app reads', async () => {
  const files = { '/data/index.v6.json': read('index.v6.json') };
  for (const f of lineFiles) files[`/data/lines/${f}`] = read(`lines/${f}`);
  serve(files);
  const { fetchIndex, fetchLine, MAP_FILE_SCHEMA } = await fresh();
  const file = await fetchIndex();
  assert.equal(file.schema, MAP_FILE_SCHEMA);
  const drawn = file.directions.filter((v) => v.shape);
  assert.equal(drawn.length, lineFiles.length, 'one line file per drawn direction, and no other');
  for (const v of drawn)
    assert.ok(
      (await fetchLine(v.id)).coordinates.length >= v.shape.coordinates.length,
      `${v.id}: its line has fewer points than its overview`,
    );
});

// The file diet (scripts/publish/publish-map.mjs): a full line's points and a
// hotspot's corners carry 6 decimals (about 0.1 m), an overview's 5. The
// editor saves 15 or more, and those digits were half the file's bytes.
// Checked on the committed files, so a publish that forgets the rounding
// cannot land quietly.
test('the committed files carry no more decimals than the publish script writes', () => {
  const decimals = (n) => (String(n).split('.')[1] ?? '').length;
  const worst = { overview: 0, line: 0, hotspot: 0 };
  const file = read('index.v6.json');
  for (const v of file.variants)
    for (const c of v.overview?.coordinates ?? [])
      for (const n of c) worst.overview = Math.max(worst.overview, decimals(n));
  for (const f of lineFiles)
    for (const c of read(`lines/${f}`).shape.coordinates)
      for (const n of c) worst.line = Math.max(worst.line, decimals(n));
  for (const s of file.stops) {
    for (const n of s.point?.coordinates ?? [])
      worst.hotspot = Math.max(worst.hotspot, decimals(n));
    for (const ring of s.area?.coordinates ?? [])
      for (const c of ring) for (const n of c) worst.hotspot = Math.max(worst.hotspot, decimals(n));
  }
  assert.ok(worst.overview <= 5, `an overview point has ${worst.overview} decimals`);
  assert.ok(worst.line <= 6, `a line point has ${worst.line} decimals`);
  assert.ok(worst.hotspot <= 6, `a hotspot corner has ${worst.hotspot} decimals`);
});

// The shapes an app installed before a line reads (scripts/publish/without-lines.mjs):
// the same map, without the lines it does not know or their stations, so it
// never draws a jeep stopping at one: shape 3 without the ferry, shapes 1 and 2 without any line.
// Shape 5 is the same without the EDSA Carousel, and shape 4 without the loops
// too (scripts/publish/shapes.mjs): a mode or a route with no ends that the
// older app's schema refuses the whole index for.
test('the committed older shapes are the index without the lines and loops they do not know', () => {
  const v6 = read('index.v6.json');
  const v5 = read('index.v5.json');
  const v4 = read('index.v4.json');
  const v3 = read('index.v3.json');
  const v2 = read('index.json');
  assert.equal(v6.schema, contract.MAP_FILE_SCHEMA);
  assert.equal(v5.schema, 5);
  assert.equal(v4.schema, 4);
  assert.equal(v3.schema, 3);
  assert.equal(v2.schema, 2);
  const loops = new Set(v6.variants.filter((v) => v.route.is_loop === true).map((v) => v.id));
  // A road route that starts or ends at a left-out station goes too: the old app would find no stop there.
  const cut = (modes, lines, dropLoops = true) => {
    const stations = new Set(v6.stops.filter((s) => lines.includes(s.line)).map((s) => s.id));
    const endsAtStation = (route) =>
      stations.has(route.head_stop_id) || stations.has(route.tail_stop_id);
    const gone = new Set(
      v6.variants
        .filter(
          (v) =>
            (dropLoops && loops.has(v.id)) ||
            modes.includes(v.route.mode) ||
            endsAtStation(v.route),
        )
        .map((v) => v.id),
    );
    return { gone, stations };
  };
  const CAROUSEL = [['busway'], ['EDSA-C']];
  const plus = ([modes, lines], [more, moreLines]) => [
    [...modes, ...more],
    [...lines, ...moreLines],
  ];
  for (const [old, { gone, stations }] of [
    [v5, cut(...CAROUSEL, false)],
    [v4, cut(...CAROUSEL)],
    [v3, cut(...plus([['ferry'], ['PRFS']], CAROUSEL))],
    [
      v2,
      cut(
        ...plus(
          [
            ['lrt', 'mrt', 'ferry'],
            ['LRT-1', 'LRT-2', 'MRT-3', 'PRFS'],
          ],
          CAROUSEL,
        ),
      ),
    ],
  ]) {
    assert.deepEqual(
      old.variants.map((v) => v.id),
      v6.variants.filter((v) => !gone.has(v.id)).map((v) => v.id),
    );
    assert.deepEqual(
      old.stops.map((s) => s.id),
      v6.stops.filter((s) => !stations.has(s.id)).map((s) => s.id),
    );
    assert.equal(
      old.links.some((l) => gone.has(l.route_variant_id) || stations.has(l.stop_id)),
      false,
    );
    assert.equal(old.published_at, v6.published_at);
  }
});

// An app updated while offline: its worker stored an older index — shape 3,
// /data/index.v3.json, or shape 2, /data/index.json — and has nothing yet
// under the new path. The newest such copy is the map, marked stale; with
// none stored, the network's error stands.
test('offline after an update, the newest stored older copy is the map, marked stale', async () => {
  const offline = () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
  };
  const stored = { ...base, schema: 2, variants: [direction] };
  try {
    offline();
    globalThis.caches = {
      match: async (url, opts) =>
        url === '/data/index.json' && opts?.cacheName === 'map-file'
          ? new Response(JSON.stringify(stored))
          : undefined,
    };
    const a = await fresh();
    const file = await a.fetchIndex();
    assert.equal(file.schema, 2);
    assert.deepEqual(file.directions[0].shape, overview);
    assert.equal(a.indexIsStale(), true);

    // Shape 3 stored beside shape 2: the newer one.
    const v3 = { ...base, schema: 3, variants: [direction, { ...direction, id: 'd2' }] };
    globalThis.caches = {
      match: async (url) =>
        url === '/data/index.v3.json'
          ? new Response(JSON.stringify(v3))
          : url === '/data/index.json'
            ? new Response(JSON.stringify(stored))
            : undefined,
    };
    const b = await fresh();
    assert.equal((await b.fetchIndex()).schema, 3);
    assert.equal(b.indexIsStale(), true);

    globalThis.caches = { match: async () => undefined };
    await assert.rejects((await fresh()).fetchIndex(), { message: 'Failed to fetch' });

    // A stored copy that is not the shape its path holds is no map: the network's error stands.
    globalThis.caches = {
      match: async () => new Response(JSON.stringify({ ...stored, schema: 1 })),
    };
    await assert.rejects((await fresh()).fetchIndex(), { message: 'Failed to fetch' });
  } finally {
    delete globalThis.caches;
  }
});

// Review of 2026-10-03, finding 16: the worker falls back to its copy only
// when fetch fails outright; a 5xx reached the page, which showed the error
// banner with a good copy in the store.
test("a server's error with a stored copy shows the copy, marked stale", async () => {
  const stored = { '/data/index.v6.json': { ...base, published_at: '2026-09-30T00:00:00Z' } };
  globalThis.caches = {
    match: async (url, { cacheName }) =>
      cacheName === 'map-file' && stored[url]
        ? new Response(JSON.stringify(stored[url]), { status: 200 })
        : undefined,
  };
  try {
    index('gone', { status: 503 });
    const a = await fresh();
    const file = await a.fetchIndex();
    assert.equal(file.publishedAt, '2026-09-30T00:00:00Z');
    assert.equal(a.indexIsStale(), true);
    // Only an older shape kept: that one, as offline; the newest first.
    delete stored['/data/index.v6.json'];
    stored['/data/index.v4.json'] = { ...base, schema: 4 };
    stored['/data/index.v3.json'] = { ...base, schema: 3 };
    const b = await fresh();
    assert.equal((await b.fetchIndex()).schema, 4);
    delete stored['/data/index.v4.json'];
    assert.equal((await (await fresh()).fetchIndex()).schema, 3);
    // Nothing kept: the error, as before.
    delete stored['/data/index.v3.json'];
    await assert.rejects((await fresh()).fetchIndex(), {
      message: '/data/index.v6.json: HTTP 503',
    });
  } finally {
    delete globalThis.caches;
  }
});

test('the page served in place of a missing index shows the stored copy too', async () => {
  globalThis.caches = {
    match: async (url, { cacheName }) =>
      cacheName === 'map-file' && url === '/data/index.v6.json'
        ? new Response(JSON.stringify(base), { status: 200 })
        : undefined,
  };
  try {
    index('<!doctype html><title>Para</title>', { headers: { 'content-type': 'text/html' } });
    const a = await fresh();
    assert.equal((await a.fetchIndex()).schema, 6);
    assert.equal(a.indexIsStale(), true);
  } finally {
    delete globalThis.caches;
  }
  index('<!doctype html>', { headers: { 'content-type': 'text/html' } });
  await assert.rejects((await fresh()).fetchIndex(), { message: '/data/index.v6.json: not JSON' });
});

// The cheap-phone plan, step 16 (g), 2026-10-04: the public map's age is set
// anew only when it says something new (status.ts, sameAge), so a full line
// read — a new list of directions — renders nothing more.
test("step 16 (g): the map's age, the same date and the same copy, is the one already set; a new date or copy is the new one", async () => {
  const { sameAge } = await import('../../src/features/published-map/status.ts');
  const was = { publishedAt: '2026-09-29T11:33:22Z', stale: false };
  assert.equal(sameAge(was, { publishedAt: '2026-09-29T11:33:22Z', stale: false }), was);
  const newer = { publishedAt: '2026-10-04T00:00:00Z', stale: false };
  assert.equal(sameAge(was, newer), newer);
  const stored = { publishedAt: '2026-09-29T11:33:22Z', stale: true };
  assert.equal(sameAge(was, stored), stored);
  const none = { publishedAt: null, stale: false };
  const first = { publishedAt: '2026-09-29T11:33:22Z', stale: false };
  assert.equal(sameAge(none, first), first, 'the first read sets it');
  assert.equal(sameAge(none, { publishedAt: null, stale: false }), none);
});

// Commuter-app ticket 03: the reader keeps no copies of its own. A page or app that gives no
// store has the network's answer only, even with the browser's cache full; one that gives its
// own store (the native app's) has its copy, marked stale.
test('with no store given there is no stored copy; a store given is read instead', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  const copy = { ...base, published_at: '2026-09-30T00:00:00Z' };
  try {
    globalThis.caches = { match: async () => new Response(JSON.stringify(copy)) };
    const k = n++;
    const bare = await import(`../../src/features/routes/published/fetch-index.ts?case=${k}`);
    await assert.rejects(bare.fetchIndex(), { message: 'Failed to fetch' });

    delete globalThis.caches;
    const own = await import(`../../src/features/routes/published/fetch-index.ts?case=${n++}`);
    const asked = [];
    own.setMapFileStore(async (url) => {
      asked.push(url);
      return url === contract.MAP_FILE_URL ? JSON.stringify(copy) : null;
    });
    assert.equal((await own.fetchIndex()).publishedAt, copy.published_at);
    assert.equal(own.indexIsStale(), true);
    assert.deepEqual(asked, [contract.MAP_FILE_URL]);
  } finally {
    delete globalThis.caches;
  }
});

// Commuter-app ticket 03: the app has no site of its own, so it gives the site's address and
// both readers fetch from there. Stored copies stay keyed by the path, as the web's worker keeps them.
test('a map file origin given is where the index and lines are fetched from', async () => {
  const at = 'https://www.para-commute.org';
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url);
    const body = {
      [`${at}/data/index.v6.json`]: { ...base, variants: [direction] },
      [`${at}/data/lines/d1.json`]: { schema: 2, id: 'd1', shape: line },
    }[url];
    return body ? json(body) : json({}, { status: 404 });
  };
  const askedStore = [];
  try {
    contract.setMapFileOrigin(at);
    const { fetchIndex, fetchLine, setMapFileStore } = await fresh();
    setMapFileStore(async (url) => {
      askedStore.push(url);
      return null;
    });
    assert.equal((await fetchIndex()).directions.length, 1);
    assert.deepEqual(await fetchLine('d1'), line);
    assert.deepEqual(asked, [`${at}/data/index.v6.json`, `${at}/data/lines/d1.json`]);
    assert.deepEqual(askedStore, [], 'answered: no stored copy asked for');
  } finally {
    contract.setMapFileOrigin('');
  }
});
