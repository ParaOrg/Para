// The stretches a direction is painted along where it passes a hintuan: which are painted
// (src/features/routes/geo/pass-runs.ts), kept per direction (src/features/routes/map/pass-stretches.ts),
// and carried by each line file with a key saying which boxes they were worked out against
// (src/features/routes/model/line-pass.ts, scripts/publish/line-file.mjs). The walk itself is held to
// a slow one by line-index-test.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/pass-stretches-test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkMapData, readPublished } from '../../scripts/checks/check-map-data.mjs';
import { lineFileText } from '../../scripts/publish/line-file.mjs';
import { PASS_WITHIN_M, passIndex } from '../../src/features/routes/geo/pass.ts';
import { passStretches } from '../../src/features/routes/geo/pass-runs.ts';
import { distanceToRingM } from '../../src/features/routes/geo/ring.ts';
import {
  passBoxes,
  stretchesOf,
  stretchesPast,
} from '../../src/features/routes/map/pass-stretches.ts';
import { setBeside } from '../../src/features/routes/model/beside-slot.ts';
import {
  besideReader,
  besideStretchesBy,
  publishedBeside,
} from '../../src/features/routes/model/beside-source.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import {
  PASS_RULE,
  boxesReached,
  linePass,
  passKey,
} from '../../src/features/routes/model/line-pass.ts';
import {
  keepLinePass,
  publishedStretches,
} from '../../src/features/routes/model/published-pass.ts';
import { besideStops } from '../../src/features/routes/model/stops-along.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

/** A direction's beside stretches by the rule, on its own line. */
const besideStretches = (v, hotspots) => besideStretchesBy(besideStops, v, hotspots);

// stretchesOf works beside stretches out by the rule the page registered: through this file's
// checks, the studio's page, and taken back after them.
before(() => setBeside(besideReader(besideStops)));
after(() => setBeside(null));

test('a line through a box is painted; one 100 m away is not', () => {
  // A 40 m box at Tala, and a straight line west to east through its middle.
  const [x, y] = [121.06, 14.735];
  const d = 20 / 111_000;
  const ring = [
    [x - d, y - d],
    [x + d, y - d],
    [x + d, y + d],
    [x - d, y + d],
  ];
  const through = [
    [x - 10 * d, y],
    [x + 10 * d, y],
  ];
  const stretch = passStretches(through, ring);
  assert.equal(stretch.length, 1);
  assert.ok(stretch[0].length >= 2);
  for (const p of [stretch[0][0], stretch[0][stretch[0].length - 1]])
    assert.ok(
      distanceToRingM(p, ring) <= PASS_WITHIN_M + 1,
      `end ${distanceToRingM(p, ring).toFixed(1)} m from the box`,
    );
  const far = [
    [x - 10 * d, y + 5 * d],
    [x + 10 * d, y + 5 * d],
  ];
  assert.deepEqual(passStretches(far, ring), []);
});

test('a line that only comes near at its end vertex gets a stub of a stretch, as passIndex lists it', () => {
  const m = 1 / 111_000;
  const ring = [
    [121.04, 14.7],
    [121.0401, 14.7],
    [121.0401, 14.7001],
    [121.04, 14.7001],
  ];
  // Coming up from the south, ending 4.5 m below the box's lower edge.
  const end = [121.04005, 14.7 - 4.5 * m];
  const line = [[121.04005, 14.7 - 40 * m], end];
  assert.ok(passIndex(line, ring) >= 0);
  const out = passStretches(line, ring);
  assert.equal(out.length, 1);
  assert.equal(out[0].length, 2);
  assert.deepEqual(out[0][1], end);
  assert.ok(haversine(out[0][0], end) <= 1.01);
  // The other way round: the line starts there and leaves.
  const back = passStretches([...line].reverse(), ring);
  assert.equal(back.length, 1);
  assert.deepEqual(back[0][0], end);
});

// A flat patch of Tala: metres east and north of a corner, as lng/lat.
const [X0, Y0] = [121.05, 14.73];
const at = (eastM, northM) => [
  X0 + eastM / (111_320 * Math.cos((Y0 * Math.PI) / 180)),
  Y0 + northM / 110_574,
];
const squareAt = (eastM, northM, halfM = 15) => ({
  type: 'Polygon',
  coordinates: [
    [
      at(eastM - halfM, northM - halfM),
      at(eastM + halfM, northM - halfM),
      at(eastM + halfM, northM + halfM),
      at(eastM - halfM, northM + halfM),
      at(eastM - halfM, northM - halfM),
    ],
  ],
});
const hotspot = (id, kind, eastM, northM, extra = {}) => ({
  id,
  name: id,
  informal: null,
  aliases: [],
  kind,
  point: { type: 'Point', coordinates: at(eastM, northM) },
  area: squareAt(eastM, northM),
  note: null,
  createdAt: '2026-10-05T00:00:00Z',
  ...extra,
});
/** A jeep down the road, west to east, every 25 m for a kilometre, with a hintuan beside the road at 300 m and one on it at 700 m. */
const smallMap = () => {
  const line = Array.from({ length: 41 }, (_, i) => at(i * 25, 0));
  const v = {
    id: 'd',
    routeId: 'r',
    name: 'West → East',
    originTerminal: null,
    destinationTerminal: null,
    shape: { type: 'LineString', coordinates: line },
    reversed: false,
    confidence: 'drawn',
    route: { id: 'r', mode: 'jeepney', headHotspotId: 'West', tailHotspotId: 'East' },
  };
  const stops = [
    hotspot('West', 'terminal', 0, 0),
    hotspot('Beside', 'hintuan', 300, 18),
    hotspot('On', 'hintuan', 700, 0),
    hotspot('East', 'terminal', 1000, 0),
  ];
  return { v, stops };
};
/** The direction as the app holds it once its line file is read: the line object the file brought (loadLine, useSavedRoutes' withLine). */
const asRead = (v, text) => {
  const file = JSON.parse(text);
  keepLinePass(file.shape, file);
  return { file, v: { ...v, shape: file.shape } };
};
const coordsOf = (features) => features.map((f) => f.geometry.coordinates);

test('each hintuan with a box is painted, as its direction, and no terminal; asked again, the very same array', () => {
  const { v, stops } = smallMap();
  const boxes = passBoxes(stops);
  const first = stretchesOf(v, boxes);
  const past = (id) =>
    passStretches(v.shape.coordinates, hotspotRing(stops.find((s) => s.id === id)));
  assert.deepStrictEqual(
    first,
    [...past('Beside'), ...past('On')].map((coordinates) => ({
      type: 'Feature',
      properties: { id: 'd', routeId: 'r' },
      geometry: { type: 'LineString', coordinates },
    })),
  );
  assert.equal(first.length, 2);
  assert.equal(stretchesOf(v, boxes), first, 'the same direction and boxes: kept');
  assert.deepStrictEqual(stretchesOf({ ...v, shape: null }, boxes), [], 'no line yet, no stretch');
});

test('a new line, or new boxes, and the stretches are worked out anew', () => {
  const { v, stops } = smallMap();
  const boxes = passBoxes(stops);
  const first = stretchesOf(v, boxes);
  // A line arriving makes the direction a new object (useSavedRoutes' withLine): never the old stretches.
  const turned = { ...v, shape: { ...v.shape, coordinates: [...v.shape.coordinates].reverse() } };
  const again = stretchesOf(turned, boxes);
  assert.deepStrictEqual(again, stretchesPast(turned, boxes));
  assert.notDeepStrictEqual(again, first, 'the line turned round is painted the other way');
  // Another list of stops makes other boxes: nothing kept from the last.
  const moved = passBoxes(stops.map((s) => (s.id === 'On' ? { ...s, area: squareAt(760, 0) } : s)));
  assert.deepStrictEqual(stretchesOf(v, moved), stretchesPast(v, moved));
  assert.notDeepStrictEqual(stretchesOf(v, moved), first, 'the box moved, and so did its stretch');
  // The same stops again, a new list: worked out anew, the same stretches.
  const sameAgain = passBoxes(stops);
  assert.notEqual(stretchesOf(v, sameAgain), first);
  assert.deepStrictEqual(stretchesOf(v, sameAgain), first);
});

test('the publish writes the stretches the app works out, the same points exactly, and their key', () => {
  const { v, stops } = smallMap();
  const boxes = passBoxes(stops);
  const { pass, passKey: key } = linePass(v, boxes);
  assert.deepStrictEqual(pass, coordsOf(stretchesPast(v, boxes)));
  assert.equal(pass.length, 2, 'one stretch past each hintuan');
  assert.match(key, /^[0-9a-z]{1,11}$/, 'a short key');
  assert.equal(key, passKey(boxesReached(v, v.shape.coordinates, boxes)));
  // The file: the line as it was, then the stretches. JSON carries every number exactly.
  const text = lineFileText(v, boxes);
  assert.ok(
    text.startsWith(JSON.stringify({ schema: 2, id: 'd', shape: v.shape }).slice(0, -1) + ','),
    text.slice(0, 80),
  );
  assert.ok(text.endsWith('}\n'));
  assert.deepStrictEqual(JSON.parse(text).pass, pass);
});

test("a line file whose key is the index's own: its stretches are the ones painted, equal to those worked out", () => {
  const { v, stops } = smallMap();
  const boxes = passBoxes(stops);
  const { file, v: read } = asRead(v, lineFileText(v, boxes));
  const taken = publishedStretches(read, boxes);
  assert.ok(taken, 'taken from the file');
  assert.deepStrictEqual(taken, stretchesPast(read, boxes));
  // stretchesOf takes them (the very arrays the file brought), not a walk of its own.
  const kept = stretchesOf(read, boxes);
  assert.deepStrictEqual(kept, stretchesPast(read, boxes));
  kept.forEach((f, i) =>
    assert.equal(f.geometry.coordinates, file.pass[i], `stretch ${i} is the file's own`),
  );
  // A file's stretches are taken as they are when the key holds: proof that it is the file's that are painted.
  const made = { ...file, pass: [[at(0, 1), at(1, 1)]] };
  const { v: trusted } = asRead(v, JSON.stringify(made));
  assert.deepStrictEqual(coordsOf(stretchesOf(trusted, boxes)), made.pass);
});

test('a hintuan moved, added, gone, of another id, or a station the road route now stops at: another key, and the stretches are worked out', () => {
  const { v, stops } = smallMap();
  const { file, v: read } = asRead(v, lineFileText(v, passBoxes(stops)));
  const changed = {
    'a hintuan moved 2 m': stops.map((s) => (s.id === 'On' ? { ...s, area: squareAt(702, 0) } : s)),
    'a hintuan added on the road': [...stops, hotspot('New', 'hintuan', 500, 0)],
    'a hintuan gone': stops.filter((s) => s.id !== 'Beside'),
    'a hintuan of another id in the same box': stops.map((s) =>
      s.id === 'On' ? { ...s, id: 'On2' } : s,
    ),
    'a station added on the road, which the jeep stops at as at any hintuan': [
      ...stops,
      hotspot('Station', 'hintuan', 500, 0, { line: 'LRT-1' }),
    ],
    'a hintuan made a terminal': stops.map((s) =>
      s.id === 'Beside' ? { ...s, kind: 'terminal' } : s,
    ),
  };
  for (const [what, other] of Object.entries(changed)) {
    const boxes = passBoxes(other);
    assert.equal(publishedStretches(read, boxes), null, what);
    const kept = stretchesOf(read, boxes);
    assert.deepStrictEqual(kept, stretchesPast(read, boxes), what);
    assert.ok(
      kept.every((f, i) => f.geometry.coordinates !== file.pass[i]),
      `${what}: worked out, not the file's`,
    );
  }
  // The route made a train: it stops at none of the jeep's hintuans, and a road hintuan added
  // under its track leaves its key as it was.
  const train = { ...read, route: { ...read.route, mode: 'lrt', routeCode: 'LRT-1' } };
  const trainKey = (boxes) => linePass(train, boxes).passKey;
  assert.equal(
    trainKey(passBoxes([...stops, hotspot('Under', 'hintuan', 500, 0)])),
    trainKey(passBoxes(stops)),
  );
  assert.equal(publishedStretches(train, passBoxes(stops)), null);
  assert.deepStrictEqual(stretchesOf(train, passBoxes(stops)), []);
});

test('a box bound the other way has no stretch and is not in the key; one the direction stops at is', () => {
  const { v, stops } = smallMap();
  const bounded = stops.map((s) => (s.id === 'On' ? { ...s, bound: 'Westbound' } : s));
  const stoppedAt = (directionIds) =>
    linePass(v, passBoxes(bounded.map((s) => (s.id === 'On' ? { ...s, directionIds } : s))));
  assert.deepStrictEqual(stoppedAt([v.id]), linePass(v, passBoxes(stops)));
  const without = stops.filter((s) => s.id !== 'On');
  assert.deepStrictEqual(stoppedAt(['back']), linePass(v, passBoxes(without)));
  // A file worked out before the box had its bound is not taken.
  const { v: read } = asRead(v, lineFileText(v, passBoxes(stops)));
  const now = passBoxes(bounded.map((s) => ({ ...s, directionIds: s.bound ? [] : undefined })));
  assert.equal(publishedStretches(read, now), null);
  assert.equal(stretchesOf(read, now).length, 1);
});

test('what does not change the stretches does not change the key', () => {
  const { v, stops } = smallMap();
  const key = linePass(v, passBoxes(stops)).passKey;
  const same = {
    'a hintuan 2 km away': [...stops, hotspot('Far', 'hintuan', 3000, 2000)],
    'a hintuan made a station, which the jeep stops at all the same': stops.map((s) =>
      s.id === 'On' ? { ...s, line: 'LRT-1' } : s,
    ),
    'a hintuan renamed': stops.map((s) =>
      s.id === 'On' ? { ...s, name: 'Renamed', informal: 'Elsewhere' } : s,
    ),
    'a hintuan without a box': [...stops, { ...hotspot('Loose', 'hintuan', 500, 0), area: null }],
    'a terminal moved': stops.map((s) => (s.id === 'East' ? { ...s, area: squareAt(990, 0) } : s)),
  };
  for (const [what, other] of Object.entries(same))
    assert.equal(linePass(v, passBoxes(other)).passKey, key, what);
});

test('a line file without stretches, or with them unreadable, is worked out as before', () => {
  const { v, stops } = smallMap();
  const boxes = passBoxes(stops);
  const good = JSON.parse(lineFileText(v, boxes));
  const files = {
    'no pass': { schema: 2, id: 'd', shape: v.shape },
    'a key and no stretches': { ...good, pass: undefined },
    'stretches and no key': { ...good, passKey: undefined },
    'a key that is not a string': { ...good, passKey: 42 },
    'a one-point stretch': { ...good, pass: [[good.pass[0][0]]] },
    'a point of three numbers': {
      ...good,
      pass: [
        [
          [1, 2, 3],
          [1, 2],
        ],
      ],
    },
    'a point that is not a number': {
      ...good,
      pass: [
        [
          ['1', 2],
          [1, 2],
        ],
      ],
    },
    'stretches that are not a list': { ...good, pass: { 0: good.pass[0] } },
  };
  for (const [what, file] of Object.entries(files)) {
    const { v: read } = asRead(v, JSON.stringify(file));
    assert.equal(publishedStretches(read, boxes), null, what);
    assert.deepStrictEqual(stretchesOf(read, boxes), stretchesPast(v, boxes), what);
  }
  // The studio's lines, and a line made anew from one read (a turned line, a redraw): never the file's.
  const { v: read } = asRead(v, JSON.stringify(good));
  assert.ok(publishedStretches(read, boxes));
  assert.equal(publishedStretches({ ...read, shape: { ...read.shape } }, boxes), null);
  assert.equal(publishedStretches(v, boxes), null);
});

/**
 * What the rule paints on made-up lines past made-up boxes: lines straight
 * through, alongside within five metres, past at six, ending just short,
 * and at slants. Pinned per PASS_RULE, so that a change to what
 * passStretches paints cannot ship with line files of the old rule taken
 * as the new one's.
 */
const RULE_PINS = { 1: '98b51ed8c48d8b963612264f438fac24fa51e755' };
test("the rule's fingerprint is pinned to PASS_RULE", () => {
  const stops = [
    hotspot('A', 'hintuan', 100, 0),
    hotspot('B', 'hintuan', 300, 19.5),
    hotspot('C', 'hintuan', 500, 21),
    hotspot('D', 'hintuan', 700, -10, { area: squareAt(700, -10, 6) }),
    hotspot('E', 'hintuan', 940, 0, { area: squareAt(940, 0, 8) }),
  ];
  const lines = [
    Array.from({ length: 21 }, (_, i) => at(i * 50, 0))
      .slice(0, 19)
      .concat([at(928, 0)]),
    [at(0, -40), at(260, 30), at(520, -30), at(760, 25), at(1000, -5)],
    [at(950, 30), at(300, 10), at(90, -12)],
  ];
  const boxes = passBoxes(stops);
  const painted = lines.map(
    (line, i) =>
      linePass(
        {
          id: `l${i}`,
          route: { mode: 'jeepney' },
          shape: { type: 'LineString', coordinates: line },
        },
        boxes,
      ).pass,
  );
  assert.ok(painted.flat().length >= 6, `${painted.flat().length} stretches`);
  const fingerprint = createHash('sha1').update(JSON.stringify(painted)).digest('hex');
  assert.equal(
    fingerprint,
    RULE_PINS[PASS_RULE],
    'what passStretches paints has changed: bump PASS_RULE in src/features/routes/model/line-pass.ts, so line files published by the old rule are worked out again, and pin this fingerprint under the new number',
  );
});

test('the publish and the map data check import nothing from npm but zod and the database driver, all the way down (their workflow installs the runtime dependencies for it)', () => {
  const root = new URL('../../', import.meta.url);
  const seen = new Set();
  const outside = [];
  const walk = (url) => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    const text = readFileSync(url, 'utf8');
    // Type-only imports are stripped before Node runs the file.
    for (const m of text.matchAll(
      /^\s*(?:import|export)\s+(?!type\b)[^'"]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm,
    )) {
      const spec = m[1] ?? m[2];
      if (spec.startsWith('node:')) continue;
      // `@/x` is src/x (vite.config.ts, tsconfig.json, the Node hook): ours, not npm.
      const local = spec.startsWith('@/')
        ? new URL('src/' + spec.slice(2), root)
        : spec.startsWith('.')
          ? new URL(spec, url)
          : null;
      if (!local) {
        outside.push(`${url.pathname.slice(root.pathname.length)}: ${spec}`);
        continue;
      }
      let next = local;
      if (!/\.[a-z]+$/i.test(spec))
        next = [
          new URL(local.href + '.ts'),
          new URL(local.href + '.tsx'),
          new URL(local.href + '/index.ts'),
        ].find((u) => {
          try {
            readFileSync(u);
            return true;
          } catch {
            return false;
          }
        });
      walk(next);
    }
  };
  walk(new URL('scripts/publish/publish-map.mjs', root));
  assert.ok(
    [...seen].some((u) => u.endsWith('/src/features/routes/model/line-pass.ts')),
    'the publish reaches line-pass.ts',
  );
  // The check the same workflow runs after it, which reads the app's map file shape.
  walk(new URL('scripts/checks/check-map-data.mjs', root));
  assert.ok(
    [...seen].some((u) => u.endsWith('/scripts/checks/check-map-data.mjs')),
    'the check walked too',
  );
  assert.ok(
    [...seen].some((u) => u.endsWith('/src/features/routes/published/map-file.ts')),
    'they reach map-file.ts',
  );
  // zod reads the index's shape for them, and postgres signs in as publish_reader, in that one
  // file: the two packages the workflow's `npm ci --omit=dev` is for. Anything else from npm is a
  // surprise.
  assert.deepEqual([...new Set(outside.map((o) => o.split(': ')[1]))].sort(), [
    'postgres',
    'zod/mini',
  ]);
  assert.deepEqual(
    outside.filter((o) => o.endsWith(': postgres')),
    ['scripts/publish/read-postgres.mjs: postgres'],
  );
});

// The committed map, as the next publish would write it: a copy of
// public/data in a temporary folder (TMPDIR), every line file written with
// its stretches by the publish's own lineFileText, then read back the ways
// the app and the check read it.
test('on a copy of public/data, every line file written with its stretches is read by the app and painted as it works them out', async () => {
  const committed = fileURLToPath(new URL('../../public/data/', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'para-pass-'));
  try {
    cpSync(committed, dir, { recursive: true });
    const indexPath = join(dir, 'index.v4.json');
    const index = readPublished(indexPath).file;
    const boxes = passBoxes(index.hotspots);
    let before = 0;
    let after = 0;
    for (const v of index.directions.filter((x) => x.shape)) {
      const path = join(dir, 'lines', `${v.id}.json`);
      const old = readFileSync(path, 'utf8');
      const text = lineFileText(v, boxes, index.hotspots);
      // The line is the file's as it was, byte for byte: the stretches are
      // added after it. The committed file is that line, alone or with stretches
      // after it: either way its line is held here, not the stretches it may
      // carry, which are written afresh.
      const was = JSON.parse(old);
      const line = JSON.stringify({ schema: was.schema, id: was.id, shape: was.shape });
      assert.ok(
        old === line + '\n' || old.startsWith(line.slice(0, -1) + ',"pass":'),
        `${v.id}: the committed file is its line, then its stretches if it has any`,
      );
      assert.ok(text.startsWith(line.slice(0, -1) + ','), `${v.id}: the line is as it was`);
      writeFileSync(path, text);
      before += line.length + 1;
      after += text.length;
    }
    console.log(
      `  ${index.directions.filter((x) => x.shape).length} line files, ${before} -> ${after} bytes`,
    );

    // The check reads them back: the stretches are its own, and nothing is said of them.
    const { file: back, problems } = readPublished(indexPath);
    assert.deepEqual(problems, []);
    assert.ok(
      back.directions
        .filter((x) => x.shape)
        .every((x) => typeof x.passKey === 'string' && Array.isArray(x.pass)),
    );
    const r = checkMapData(back);
    assert.deepEqual(r.problems, []);
    assert.equal(
      r.notes.some((n) => /orange stretches/.test(n)),
      false,
      r.notes.join(' | '),
    );

    // The app reads them (map-file.ts, over a fetch that serves the copy) and paints the file's, equal to what it works out.
    globalThis.fetch = async (url) => {
      try {
        return new Response(readFileSync(join(dir, String(url).replace(/^\/data\//, ''))), {
          headers: { 'content-type': 'application/json' },
        });
      } catch {
        return new Response('not here', { status: 404 });
      }
    };
    const { fetchIndex } = await import(
      `../../src/features/routes/published/fetch-index.ts?pass=${Date.now()}`
    );
    const { fetchLine } = await import(
      `../../src/features/routes/published/fetch-line.ts?pass=${Date.now()}`
    );
    const map = await fetchIndex();
    const appBoxes = passBoxes(map.hotspots);
    let taken = 0;
    let stretches = 0;
    for (const row of map.directions.filter((x) => x.shape)) {
      const v = { ...row, shape: await fetchLine(row.id) };
      const fromFile = publishedStretches(v, appBoxes);
      assert.ok(fromFile, `${v.id}: the file's stretches are taken`);
      // Its 5 m stretches worked out again; its beside ones as its file brings them, the publish's.
      const beside = publishedBeside(v).map((b) => ({
        ...b,
        hotspot: map.hotspots.find((s) => s.id === b.id),
      }));
      assert.deepStrictEqual(
        fromFile,
        stretchesPast(v, appBoxes, beside),
        `${v.id}: the same as worked out`,
      );
      assert.deepStrictEqual(stretchesOf(v, appBoxes, map.hotspots), fromFile);
      taken++;
      stretches += fromFile.length;
    }
    assert.ok(taken >= 2 && stretches > 50, `${taken} directions, ${stretches} stretches`);

    // Against an older index (shape 3: no ferry), only lines whose hintuans it has all are taken; the rest are worked out, the same.
    const v3 = readPublished(join(dir, 'index.v3.json')).file;
    const v3Boxes = passBoxes(v3.hotspots);
    for (const row of v3.directions.filter((x) => x.shape)) {
      const v = { ...row, shape: await fetchLine(row.id) };
      assert.deepStrictEqual(
        stretchesOf(v, v3Boxes, v3.hotspots),
        stretchesPast(v, v3Boxes, besideStretches(v, v3.hotspots)),
        `${v.id} against shape 3`,
      );
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// A committed line file may carry stretches or not. Either way it is painted as worked out, and
// the same line as a file without stretches brings it is worked out on the spot.
test('the committed line files, with stretches or without, are painted as worked out, and without them worked out as before', async () => {
  const data = fileURLToPath(new URL('../../public/data/', import.meta.url));
  globalThis.fetch = async (url) => {
    try {
      return new Response(readFileSync(join(data, String(url).replace(/^\/data\//, ''))), {
        headers: { 'content-type': 'application/json' },
      });
    } catch {
      return new Response('not here', { status: 404 });
    }
  };
  const { fetchIndex } = await import(
    `../../src/features/routes/published/fetch-index.ts?committed=${Date.now()}`
  );
  const { fetchLine } = await import(
    `../../src/features/routes/published/fetch-line.ts?committed=${Date.now()}`
  );
  const map = await fetchIndex();
  const boxes = passBoxes(map.hotspots);
  for (const row of map.directions.filter((x) => x.shape)) {
    const line = await fetchLine(row.id);
    const file = JSON.parse(readFileSync(join(data, 'lines', `${row.id}.json`), 'utf8'));
    const v = { ...row, shape: line };
    if (!('pass' in file))
      assert.equal(
        publishedStretches(v, boxes),
        null,
        `${row.id}: nothing taken from a file without stretches`,
      );
    // Its beside stretches are the publish's, judged on the direction's full line: as the file
    // brings them. (Which boxes they are is the rule's, held on fixtures in beside-test.mjs: the
    // full line is not in the committed files.)
    const fromFile = publishedBeside(v).map((b) => ({
      ...b,
      hotspot: map.hotspots.find((s) => s.id === b.id),
    }));
    assert.deepStrictEqual(stretchesOf(v, boxes, map.hotspots), stretchesPast(v, boxes, fromFile));
    // A copy of the line is one no file brought (what a file brings is kept
    // by the very object read): nothing taken, worked out as before.
    const bare = { ...row, shape: structuredClone(line) };
    assert.equal(
      publishedStretches(bare, boxes),
      null,
      `${row.id}: nothing taken for a line its file did not bring`,
    );
    assert.deepStrictEqual(
      stretchesOf(bare, boxes, map.hotspots),
      stretchesPast(bare, boxes, besideStretches(bare, map.hotspots)),
    );
  }
});
