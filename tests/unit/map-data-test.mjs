// The map data check (scripts/checks/check-map-data.mjs) against small maps with
// one thing wrong each, and against the committed map.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-data-test.mjs
//
// Why this exists: the check stands between the nightly publish and the
// public map. It must stop a file the app cannot show honestly, and only
// that; a line that ends far from its terminal, or a link the line does not
// honour, is the owner's to look at, never a reason to leave the map stale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  asModel,
  checkMapData,
  contributorFieldsIn,
  markdownReport,
  END_WITHIN_M,
  readPublished,
} from '../../scripts/checks/check-map-data.mjs';
import { fileURLToPath } from 'node:url';
import { runPublish, tablesOf } from './fixtures/run-publish.mjs';
import { at, box, direction, good, road, route, stop } from './fixtures/small-map.mjs';

/**
 * The committed map, every line in full: the index and its lines/
 * (check-map-data.mjs). A line file missing, not its direction's, or of
 * another length than the index says fails here, not quietly further on.
 */
const published = () => {
  const { file, problems } = readPublished(
    fileURLToPath(new URL('../../public/data/index.v6.json', import.meta.url)),
  );
  assert.deepEqual(problems, []);
  return file;
};

test('a map whose links, line and ends agree has nothing to report', () => {
  const r = checkMapData(good());
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.warnings, []);
  assert.match(markdownReport(good(), r), /Nothing to report/);
});

test('a link to a hotspot that is not in the file is a problem, so the map is not published', () => {
  const m = good();
  m.links.push({ route_variant_id: 'd', stop_id: 'Gone', stop_sequence: 3 });
  const r = checkMapData(m);
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /hotspot Gone/);
  assert.match(markdownReport(m, r), /not published/);
});

test('a route whose end hotspot is missing is a problem', () => {
  const m = good();
  m.stops = m.stops.filter((s) => s.id !== 'East');
  const r = checkMapData(m);
  assert.ok(
    r.problems.some((p) => /tail hotspot East/.test(p)),
    r.problems.join(' | '),
  );
});

test('an id twice, a hotspot without a point, a link to a missing direction: problems', () => {
  const m = good();
  m.stops.push(stop('Mid', 'hintuan', 700, 0));
  m.stops.push(stop('Nowhere', 'hintuan', 800, 0, { point: null }));
  m.links.push({ route_variant_id: 'x', stop_id: 'Mid', stop_sequence: 0 });
  const r = checkMapData(m);
  assert.ok(r.problems.some((p) => /Mid appears twice/.test(p)));
  assert.ok(r.problems.some((p) => /"Nowhere".*no point/.test(p)));
  assert.ok(r.problems.some((p) => /direction x/.test(p)));
});

test(`a line that ends more than ${END_WITHIN_M} m from its terminal is a warning, not a problem`, () => {
  const m = good();
  m.variants = [direction(road(0, 600))];
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /the line ends 385 m from East/);
});

test('a line drawn from the far end is a note; the app turns it round', () => {
  const m = good();
  m.variants = [direction(road(0, 1000).reverse())];
  const r = checkMapData(m);
  assert.deepEqual(r.warnings, []);
  assert.ok(
    r.notes.some((n) => /drawn from the far end/.test(n)),
    r.notes.join(' | '),
  );
});

test('a hintuan the line passes but is not linked to is a warning', () => {
  const m = good();
  m.links = [];
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /passes "Mid" but is not linked/);
});

test('a linked hintuan the line never reaches is a warning that says how near it comes', () => {
  const m = good();
  m.stops[1] = stop('Mid', 'hintuan', 500, 80);
  const r = checkMapData(m);
  assert.equal(r.warnings.length, 1);
  assert.match(
    r.warnings[0],
    /linked to "Mid" but the line never comes within 5 m of its box \(nearest 65 m\)/,
  );
});

test('a box the published line passes at 5.2 m is neither: the drawn line may have been nearer', () => {
  const m = good();
  m.stops[1] = stop('Mid', 'hintuan', 500, 15 + 5.2);
  assert.deepEqual(checkMapData(m).warnings, []);
  m.links = [];
  assert.deepEqual(checkMapData(m).warnings, []);
});

test('a hintuan without a box is a warning; a direction without a line is a note', () => {
  const m = good();
  m.stops.push(stop('Loose', 'hintuan', 300, 100, { area: null }));
  m.variants.push(direction(null, { id: 'back', direction_name: 'East → West', reversed: true }));
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.ok(
    r.warnings.some((w) => /"Loose" has no box/.test(w)),
    r.warnings.join(' | '),
  );
  assert.ok(r.notes.some((n) => /1 direction\(s\) not mapped yet/.test(n)));
});

test('something that is not a map is one problem', () => {
  assert.equal(checkMapData({ hello: 'world' }).problems.length, 1);
});

// The train lines (0011): the link rule asks servedBy, and the file must say
// which line a train or a station is.

const train = (line) => ({ ...route, mode: 'lrt', route_code: line });
/** The good map's two terminals named as LRT-1 stations, so a train's ends are priced. */
const stationEnds = (m) => {
  m.stops = m.stops.map((s) =>
    s.id === 'West'
      ? { ...s, informal: 'Baclaran' }
      : s.id === 'East'
        ? { ...s, informal: 'Libertad' }
        : s,
  );
  return m;
};

test('a train under a jeep hintuan is owed no link, and one it has is a warning', () => {
  const m = stationEnds(good());
  m.variants = [direction(road(0, 1000), { route: train('LRT-1') })];
  m.links = [];
  assert.deepEqual(checkMapData(m).warnings, []);
  m.links = [{ route_variant_id: 'd', stop_id: 'Mid', stop_sequence: 20 }];
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /does not stop at/);
});

test('a jeep passing a station is owed a link to it, as the train over it is', () => {
  const m = stationEnds(good());
  m.stops.push(stop('EDSA', 'hintuan', 700, 0, { line: 'LRT-1' }));
  const jeep = checkMapData(m).warnings;
  assert.equal(jeep.length, 1);
  assert.match(jeep[0], /West – East · West → East: passes "EDSA" but is not linked/);
  m.links.push({ route_variant_id: 'd', stop_id: 'EDSA', stop_sequence: 20 });
  assert.deepEqual(checkMapData(m).warnings, []);
  m.variants.push({ ...direction(road(0, 1000)), id: 'rail', route: train('LRT-1') });
  const r = checkMapData(m);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /passes "EDSA" but is not linked/);
});

test('a train route with no line, or a station of no line, is a problem', () => {
  const m = good();
  m.variants = [direction(road(0, 1000), { route: train(null) })];
  m.links = [];
  assert.match(checkMapData(m).problems.join('\n'), /is not a train line/);
  const s = good();
  s.stops.push(stop('Odd', 'hintuan', 700, 0, { line: 'LRT-9' }));
  assert.match(checkMapData(s).problems.join('\n'), /"LRT-9", which is not a line/);
  const t = good();
  t.stops[0] = { ...t.stops[0], line: 'LRT-1' };
  assert.match(checkMapData(t).problems.join('\n'), /a station is a hintuan/);
});

test('a station whose name the fare table does not know is a warning', () => {
  const m = good();
  // Off the jeep's road, so that no link is owed and only the names are asked.
  m.stops.push(stop('EDSA', 'hintuan', 700, 500, { line: 'LRT-1' }));
  assert.deepEqual(checkMapData(m).warnings, []);
  m.stops.push(stop('Nowhere Station', 'hintuan', 800, 500, { line: 'LRT-1' }));
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.match(r.warnings.join('\n'), /"Nowhere Station" is not in the LRT-1 fare table/);
});

test('a station is priced by the name the card shows, not by its other names', () => {
  const m = good();
  m.stops.push(stop('Yamaha', 'hintuan', 700, 0, { line: 'LRT-1', aliases: ['Monumento'] }));
  assert.match(checkMapData(m).warnings.join('\n'), /"Yamaha" is not in the LRT-1 fare table/);
});

test('a station of no line is a problem and owes no fare warning', () => {
  const m = good();
  m.stops.push(stop('Somewhere', 'hintuan', 700, 0, { line: 'PNR' }));
  const r = checkMapData(m);
  assert.equal(r.problems.filter((p) => /"PNR", which is not a line/.test(p)).length, 1);
  assert.doesNotMatch(r.warnings.join('\n'), /fare table/);
});

test('a train whose end the fare table does not know is a warning: its card shows no fare', () => {
  const m = good();
  m.variants = [direction(road(0, 1000), { route: train('LRT-1') })];
  m.links = [];
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.match(r.warnings.join('\n'), /ends at "West", which is not in the LRT-1 fare table/);
  assert.deepEqual(checkMapData(stationEnds(m)).warnings, []);
});

// The ferry (0012): a line as a train is, free, so its stations need no fare table.
const ferry = (line) => ({ ...route, mode: 'ferry', route_code: line });

test('a ferry under a jeep hintuan is owed no link; its stations are, with no fare-table warning', () => {
  const m = good();
  m.stops.push(stop('Pier', 'hintuan', 700, 0, { line: 'PRFS' }));
  m.variants = [direction(road(0, 1000), { route: ferry('PRFS') })];
  m.links = [{ route_variant_id: 'd', stop_id: 'Pier', stop_sequence: 20 }];
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.warnings, []);
});

test('a ferry route with no line, or a train line, is a problem', () => {
  for (const code of [null, 'LRT-1']) {
    const m = good();
    m.variants = [direction(road(0, 1000), { route: ferry(code) })];
    m.links = [];
    assert.match(checkMapData(m).problems.join('\n'), /is not a ferry line/);
  }
});

// The cheap-phone plan, step 13, 2026-10-05: a line file may carry its
// direction's orange stretches (`pass`) and their key (`passKey`), which the
// app paints as they are when the key is the index's own. The check works
// them out again against the file's hintuans: where the key is the file's,
// stretches that differ are a problem; a key that is another's is a note,
// since the app works those out itself.
import { linePass, passBoxes } from '../../src/features/routes/model/line-pass.ts';
import { PASS_TOLERANCE, sameStretches } from '../../scripts/checks/check-map-data.mjs';

/** good(), its direction carrying the stretches the publish writes, or `change` of them. */
const withPass = (change = (p) => p) => {
  const m = good();
  const { pass, passKey } = linePass(toDirection(m.variants[0]), passBoxes(m.stops.map(toHotspot)));
  assert.ok(pass.length > 0);
  m.variants[0] = { ...m.variants[0], ...change({ pass, passKey }) };
  return m;
};
const passNote = (r) => r.notes.filter((n) => /orange stretches/.test(n));

test('step 13: stretches a line file carries that its line and hintuans make: nothing to report', () => {
  const r = checkMapData(withPass());
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.warnings, []);
  assert.deepEqual(passNote(r), []);
});

test("step 13: stretches within a unit of the sixth decimal are the same; further off, under the file's own key, a problem", () => {
  const round6 = (n) => Math.round(n * 1e6) / 1e6;
  const rounded = checkMapData(
    withPass(({ pass, passKey }) => ({
      pass: pass.map((s) => s.map(([x, y]) => [round6(x), round6(y)])),
      passKey,
    })),
  );
  assert.deepEqual(rounded.problems, []);
  const nudge =
    (by) =>
    ({ pass, passKey }) => ({
      pass: pass.map((s, i) => s.map(([x, y], j) => (i === 0 && j === 0 ? [x + by, y] : [x, y]))),
      passKey,
    });
  assert.deepEqual(checkMapData(withPass(nudge(PASS_TOLERANCE * 0.9))).problems, []);
  const off = checkMapData(withPass(nudge(PASS_TOLERANCE * 3)));
  assert.equal(off.problems.length, 1);
  assert.match(
    off.problems[0],
    /orange stretches in lines\/d\.json are not the ones its line and this file's hintuans make/,
  );
  // One stretch fewer, or one point fewer, is not the same either: the
  // stretch past Mid is its two ends and the vertex at 500 m between them.
  assert.equal(
    linePass(toDirection(good().variants[0]), passBoxes(good().stops.map(toHotspot))).pass[0]
      .length,
    3,
  );
  assert.equal(
    checkMapData(withPass(({ pass, passKey }) => ({ pass: pass.slice(1), passKey }))).problems
      .length,
    1,
  );
  assert.equal(
    checkMapData(
      withPass(({ pass, passKey }) => ({
        pass: [[pass[0][0], pass[0][2]], ...pass.slice(1)],
        passKey,
      })),
    ).problems.length,
    1,
  );
  assert.equal(
    sameStretches(
      [
        [
          [0, 0],
          [1, 1],
        ],
      ],
      [
        [
          [0, 0],
          [1, 1],
        ],
      ],
    ),
    true,
  );
  assert.equal(
    sameStretches(
      [
        [
          [0, 0],
          [1, 1],
        ],
      ],
      [[[0, 0]], [[1, 1]]],
    ),
    false,
  );
});

// good() is shape 1, an older index than the one the app reads: there these
// stay a note (against the newest, a warning since 2026-10-06: below).
test('step 13: stretches worked out against other hintuans, or unreadable, are a note: the app works them out itself', () => {
  for (const [what, change] of [
    ['another key', ({ pass }) => ({ pass, passKey: 'other' })],
    ['no key', ({ pass }) => ({ pass })],
    ['unreadable', ({ passKey }) => ({ pass: [[[1, 2, 3]]], passKey })],
  ]) {
    const r = checkMapData(withPass(change));
    assert.deepEqual(r.problems, [], what);
    assert.deepEqual(r.warnings, [], what);
    assert.equal(passNote(r).length, 1, what);
    assert.match(
      passNote(r)[0],
      /^1 line file\(s\) carry orange stretches worked out against other hintuans than this file's, or unreadable/,
    );
  }
  // The hintuan moved since: the key is another's, so the stale stretches are no problem.
  const m = withPass();
  m.stops = m.stops.map((s) => (s.id === 'Mid' ? stop('Mid', 'hintuan', 510, 0) : s));
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.equal(passNote(r).length, 1);
});

test('a line file without stretches is no problem, and nothing is said of them', () => {
  const r = checkMapData(good());
  assert.deepEqual(r.problems, []);
  assert.deepEqual(passNote(r), []);
});

// The owner's answer to question T of the cheap-phone report (2026-10-06):
// against the index the app reads (MAP_FILE_SCHEMA's, index.v6.json), which
// the publish writes every line file's stretches against, stretches the app
// will not take — under another key, a stale or a tampered one, or
// unreadable — are a warning, so the nightly run opens the owner's issue
// (publish-map.yml: the issue opens on a report without "Nothing to
// report"). Against an older index they stay a note.
import { MAP_FILE_SCHEMA } from '../../src/features/routes/published/map-file.ts';
import { lineFileText } from '../../scripts/publish/line-file.mjs';
import { besideStretchesBy } from '../../src/features/routes/model/beside-source.ts';
import { besideStops } from '../../src/features/routes/model/stops-along.ts';
import { toDirection } from '../../src/features/routes/model/direction-schema.ts';
import { toHotspot } from '../../src/features/routes/model/hotspot-schema.ts';
import { lineLength, sliceLine } from '../../src/shared/utils/geo.ts';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A direction's beside stretches by the rule, on its own line. */
const besideStretches = (v, hotspots) => besideStretchesBy(besideStops, v, hotspots);

const passWarning = (r) => r.warnings.filter((w) => /orange stretches/.test(w));
/** A small map as the index the app reads. */
const newest = (m) => ({ ...m, schema: MAP_FILE_SCHEMA });

test("T: against the newest index, stretches under another key, a stale one, or unreadable, are a warning, which opens the owner's issue", () => {
  const own = checkMapData(newest(withPass()));
  assert.deepEqual(own.warnings, [], 'its own key: nothing to report');
  assert.match(markdownReport(newest(withPass()), own), /Nothing to report/);
  const stale = withPass();
  stale.stops = stale.stops.map((s) => (s.id === 'Mid' ? stop('Mid', 'hintuan', 510, 0) : s));
  for (const [what, m] of [
    ['a key tampered with', withPass(({ pass }) => ({ pass, passKey: 'other' }))],
    ['a stale key: the hintuan moved since', stale],
    ['no key', withPass(({ pass }) => ({ pass }))],
    ['unreadable', withPass(({ passKey }) => ({ pass: [[[1, 2, 3]]], passKey }))],
  ]) {
    const r = checkMapData(newest(m));
    assert.deepEqual(r.problems, [], what);
    assert.equal(r.warnings.length, 1, what);
    assert.match(
      passWarning(r)[0],
      /^1 line file\(s\) carry orange stretches worked out against other hintuans than this index's, or unreadable, so every phone that lights them works them out itself: West – East · West → East \(lines\/d\.json\)\. The publish writes them against this very index/,
      what,
    );
    assert.deepEqual(passNote(r), [], `${what}: a warning, not a note`);
    const md = markdownReport(newest(m), r);
    assert.doesNotMatch(md, /Nothing to report/, what);
    assert.match(
      md,
      /\*\*1 thing\(s\) worth a look in the publish:\*\*\n\n- 1 line file\(s\) carry orange stretches/,
      what,
    );
    // It says "not the studio": never under the studio's heading (review of T, 2026-10-06).
    assert.doesNotMatch(md, /worth a look in the studio/, what);
    // The same file as an older index (shape 3's, 2's): a note, as before.
    for (const schema of [MAP_FILE_SCHEMA - 1, MAP_FILE_SCHEMA - 2]) {
      const older = checkMapData({ ...m, schema });
      assert.deepEqual(older.warnings, [], `${what}, shape ${schema}`);
      assert.equal(passNote(older).length, 1, `${what}, shape ${schema}`);
    }
  }
});

test("T: the report lists the publish's warning under a heading of its own, the studio's under theirs, and counts each", () => {
  // Review of T (2026-10-06): the warning ends "the publish to look at
  // (scripts/publish/line-file.mjs), not the studio", and the report listed
  // it under "worth a look in the studio". A hintuan with no box is the
  // studio's; a line file under another key is the publish's.
  const m = newest(withPass(({ pass }) => ({ pass, passKey: 'other' })));
  m.stops.push(stop('Lone', 'hintuan', 2000, 500, { area: null }));
  const r = checkMapData(m);
  assert.deepEqual(r.problems, []);
  assert.equal(
    r.warnings.length,
    2,
    "both still warnings: the run's count and the issue as before",
  );
  const md = markdownReport(m, r);
  const studio =
    /\*\*1 thing\(s\) worth a look in the studio:\*\*\n\n- hintuan "Lone" has no box[^\n]*\n\n/;
  const publish =
    /\*\*1 thing\(s\) worth a look in the publish:\*\*\n\n- 1 line file\(s\) carry orange stretches[^\n]*not the studio\n/;
  assert.match(md, studio);
  assert.match(md, publish);
  assert.ok(md.search(studio) < md.search(publish), "the studio's first, as before");
  assert.equal(md.match(/worth a look/g).length, 2);
  // Each alone: its own heading only.
  const studioOnly = good();
  studioOnly.stops.push(stop('Lone', 'hintuan', 2000, 500, { area: null }));
  const so = markdownReport(studioOnly, checkMapData(studioOnly));
  assert.match(so, /\*\*1 thing\(s\) worth a look in the studio:\*\*/);
  assert.doesNotMatch(so, /in the publish/);
  const po = markdownReport(
    newest(withPass(({ pass }) => ({ pass, passKey: 'other' }))),
    checkMapData(newest(withPass(({ pass }) => ({ pass, passKey: 'other' })))),
  );
  assert.match(po, /\*\*1 thing\(s\) worth a look in the publish:\*\*/);
  assert.doesNotMatch(po, /in the studio/);
});

// The one check here of the map as committed. The publish checks each index it writes, the older
// ones too (.github/workflows/publish-map.yml); this one is for a change to the rules. One that
// bumps PASS_RULE (src/features/routes/model/line-pass.ts) keys every stretch anew, and until the
// line files are written again every phone works its stretches out itself.
test("the committed map has no problem, and no warning of its line files' stretches", () => {
  const r = checkMapData(published());
  assert.deepEqual(r.problems, []);
  assert.deepEqual(
    passWarning(r),
    [],
    "write the committed line files again with lineFileText against this index's hintuans (scripts/publish/line-file.mjs), as the nightly publish would",
  );
  console.log(
    `  ${r.warnings.length} warning(s) on the committed map${r.warnings.length ? ':\n  ' + r.warnings.join('\n  ') : ''}`,
  );
});

test('line files as the publish writes them, read back: no warning; a tampered or a stale one is named, and no other', () => {
  const dir = mkdtempSync(join(tmpdir(), 'para-passkey-'));
  try {
    // Two directions on one road, each past a hintuan of its own.
    const near = road(0, 1000);
    const far = road(2000, 3000);
    const stops = [
      ...good().stops,
      stop('West 2', 'terminal', 2000, 0),
      stop('Mid 2', 'hintuan', 2500, 0),
      stop('East 2', 'terminal', 3000, 0),
    ];
    const farRoute = { ...route, id: 'r2', head_stop_id: 'West 2', tail_stop_id: 'East 2' };
    const variants = [
      direction(near, { confidence: 'drawn' }),
      direction(far, { id: 'd2', route_id: 'r2', route: farRoute, confidence: 'drawn' }),
    ];
    const index = {
      ...newest(good()),
      stops,
      variants: variants.map(({ shape, ...v }) => ({
        ...v,
        overview: shape,
        metres: lineLength(shape.coordinates),
      })),
      links: [...good().links, { route_variant_id: 'd2', stop_id: 'Mid 2', stop_sequence: 20 }],
    };
    const indexPath = join(dir, 'index.json');
    writeFileSync(indexPath, JSON.stringify(index));
    mkdirSync(join(dir, 'lines'));
    /** Every line file as the publish writes it against `rows`. */
    const writeLines = (rows) => {
      const hotspots = rows.map(toHotspot);
      for (const v of variants.map(toDirection))
        writeFileSync(
          join(dir, 'lines', `${v.id}.json`),
          lineFileText(v, passBoxes(hotspots), hotspots),
        );
    };
    const check = () => {
      const { file, problems } = readPublished(indexPath);
      assert.deepEqual(problems, []);
      const r = checkMapData(file);
      assert.deepEqual(r.problems, []);
      return r;
    };
    const named = (r) => {
      assert.equal(r.warnings.length, 1);
      assert.deepEqual(passWarning(r), r.warnings);
      return [...r.warnings[0].matchAll(/lines\/(\w+)\.json/g)].map((m) => m[1]);
    };

    writeLines(stops);
    assert.deepEqual(check().warnings, []);

    const path = join(dir, 'lines', 'd2.json');
    const written = JSON.parse(readFileSync(path, 'utf8'));
    writeFileSync(path, JSON.stringify({ ...written, passKey: 'tampered' }));
    assert.deepEqual(named(check()), ['d2']);

    // Kept from a publish before the first line's hintuan moved 3 m east: its key alone is another.
    writeLines(stops.map((s) => (s.id === 'Mid' ? stop('Mid', 'hintuan', 503, 0) : s)));
    assert.deepEqual(named(check()), ['d']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// A loop (0021): no head or tail, one direction, called by its signboard, its
// line closed. Published in shape 5 only, since a shape-4 app refuses the
// whole index for a route with no ends.
const loopRoute = {
  id: 'lr',
  signboard: 'UP – Ikot',
  long_name: null,
  mode: 'jeepney',
  fare_note: null,
  head_stop_id: null,
  tail_stop_id: null,
  via: null,
  name: 'UP – Ikot',
  is_loop: true,
};
const loopDirection = (line, extra = {}) => ({
  ...direction(line, { id: 'ld', route_id: 'lr', direction_name: 'UP – Ikot', route: loopRoute }),
  ...extra,
});
const ring = [at(0, 0), at(200, 0), at(200, 200), at(0, 200), at(0, 0)];
const loopMap = (extra = {}) => ({
  ...good(),
  schema: 5,
  variants: [loopDirection(ring)],
  stops: [stop('A', 'hintuan', 100, 0), stop('B', 'hintuan', 200, 100)],
  links: [
    { route_variant_id: 'ld', stop_id: 'A', stop_sequence: 1 },
    { route_variant_id: 'ld', stop_id: 'B', stop_sequence: 2 },
  ],
  ...extra,
});

test('a loop whose line is closed, with two places linked, has nothing to report and owes no ends', () => {
  const r = checkMapData(loopMap());
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.warnings, []);
});

test("a loop whose line stops short of where it began is a problem, said with the loop's name", () => {
  const open = [...ring.slice(0, -1), at(0, 60)];
  const r = checkMapData(loopMap({ variants: [loopDirection(open)] }));
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /UP – Ikot.*within 15 m of where it began/);
});

test('a loop in a file older than shape 5 is a problem; the older indexes must be written without it', () => {
  for (const schema of [1, 2, 3, 4]) {
    const r = checkMapData(loopMap({ schema }));
    assert.ok(
      r.problems.some((p) => new RegExp(`a loop in a shape-${schema} file`).test(p)),
      `shape ${schema}: ${r.problems.join(' | ')}`,
    );
  }
});

test('a loop in shape 5 is no problem: shape 5 still holds the loops beside shape 6', () => {
  assert.deepEqual(checkMapData(loopMap({ schema: 5 })).problems, []);
});

test('an EDSA Carousel route in a file older than shape 6 is a problem; in shape 6 it is not', () => {
  const carousel = (schema) =>
    checkMapData({
      ...good(),
      schema,
      variants: good().variants.map((v) => ({ ...v, route: { ...v.route, mode: 'busway' } })),
    }).problems.filter((p) => /EDSA Carousel route in a shape/.test(p));
  for (const schema of [2, 3, 4, 5])
    assert.equal(carousel(schema).length > 0, true, `shape ${schema}`);
  assert.deepEqual(carousel(6), []);
});

test('a loop with a way back, or a second direction, is a problem; one with a single place is a warning', () => {
  const back = checkMapData(
    loopMap({
      variants: [loopDirection(ring), loopDirection(ring, { id: 'ld2', reversed: true })],
    }),
  );
  assert.ok(back.problems.some((p) => /one direction/.test(p)));
  const lonely = checkMapData(loopMap({ links: [loopMap().links[0]] }));
  assert.deepEqual(lonely.problems, []);
  assert.equal(lonely.warnings.length, 2, lonely.warnings.join(' | '));
  assert.ok(lonely.warnings.some((w) => /1 place\(s\) linked/.test(w)));
});

test('a published file holding a contributor-only field is a problem', () => {
  assert.deepEqual(contributorFieldsIn({ variants: [{ id: 'v', route_id: 'r' }], stops: [] }), []);
  assert.deepEqual(
    contributorFieldsIn({ variants: [{ id: 'v', contribution_id: 'c' }], stops: [{ hinto: {} }] }),
    ['.variants[0].contribution_id', '.stops[0].hinto'],
  );
});

/**
 * good() with `extra` hintuan linked, its line `line` on `routeOf`, and the line file the
 * publish writes for it, beside stretches by the rule (or `beside`, when given): the check's
 * problems and warnings that say the app prices no ride to it, and every problem.
 */
const uncut = (extra, { line = road(0, 1000), routeOf = route, beside } = {}) => {
  const m = good();
  m.variants = [direction(line, { route: routeOf })];
  m.stops.push(extra);
  m.links.push({ route_variant_id: 'd', stop_id: extra.id, stop_sequence: 12 });
  const v = toDirection(m.variants[0]);
  const hotspots = m.stops.map(toHotspot);
  const stretches = beside ?? besideStretches(v, hotspots);
  const { pass, passKey, beside: listed } = linePass(v, passBoxes(hotspots), stretches);
  m.variants[0] = { ...m.variants[0], pass, passKey, ...(listed.length ? { beside: listed } : {}) };
  const r = checkMapData(m);
  const isUncut = (p) => p.includes(`"${extra.id}"`) && p.includes('prices no ride to it');
  return {
    stretches,
    besideIds: stretches.map((b) => b.hotspot.id),
    everyProblem: r.problems,
    problems: r.problems.filter(isUncut),
    warnings: r.warnings.filter(isUncut),
  };
};

test('a row linked beside its line with no beside stretch in the line file is a problem; with one, none', () => {
  // On the right of the road (south, going east), the box's edge 11 m off: beside, not passed.
  const beside = stop('Beside', 'hintuan', 300, -26);
  const without = uncut(beside, { beside: [] });
  assert.equal(without.problems.length, 1, without.problems.join(' | '));
  assert.match(without.problems[0], /stops at beside its line, but lines\/d\.json has no beside/);
  const withIt = uncut(beside);
  assert.deepEqual(withIt.besideIds, ['Beside']);
  assert.deepEqual(withIt.everyProblem, []);
});

test('a beside stretch in a line file that is not its line between its metres, within reach of its box, is a problem', () => {
  const beside = stop('Beside', 'hintuan', 300, -26);
  const { stretches } = uncut(beside);
  const isOff = (p) =>
    p.includes('the beside stretch for "Beside" in lines/d.json is not the line');
  const problemsOf = (change) =>
    uncut(beside, { beside: stretches.map((b) => ({ ...b, ...change(b) })) }).everyProblem;
  const moved = ({ from, to }) => ({ from: from + 50, to: to + 50 });
  assert.equal(problemsOf(moved).filter(isOff).length, 1, 'the metres are not the stretch’s');
  // The line between its metres, but 50 m along from the box.
  const along = (b) => ({
    ...moved(b),
    stretch: sliceLine(road(0, 1000), b.from + 50, b.to + 50),
  });
  assert.equal(problemsOf(along).filter(isOff).length, 1, 'out of reach of its box');
});

test('a row linked 5.2 m from its published line, with no beside stretch in its file, is a problem; with one, none', () => {
  // A box on the right of the road (south, going east), its edge 5.2 m off: no 5 m pass on the
  // published line, whatever the half metre the studio's links allow. The app cuts a ride there
  // only from a beside stretch its line file brings, which the rule owes it.
  const near = stop('Near', 'hintuan', 300, -20.2);
  const without = uncut(near, { beside: [] });
  assert.equal(without.problems.length, 1, without.problems.join(' | '));
  assert.match(without.problems[0], /passes no box of the place within 5 m/);
  const withIt = uncut(near);
  assert.deepEqual(withIt.besideIds, ['Near']);
  assert.deepEqual([...withIt.problems, ...withIt.warnings], []);
});

test('a row 5.2 m off that the rule finds no beside stop at stays a warning: the left, a sharp turn, a train', () => {
  // No publish can write a stretch for these, so they are the owner's to look at, not a stopped
  // publish: the box across the road, one at a corner where the line turns 90°, and a station.
  const cases = [
    ['on the left', stop('Left', 'hintuan', 300, 20.2), {}],
    [
      'at a sharp turn',
      stop('Corner', 'hintuan', 497, -8.2, { area: box(497, -8.2, 3) }),
      { line: [...road(0, 500), at(500, 25), at(500, 50), at(500, 75), at(500, 100)] },
    ],
    [
      'a station',
      stop('Station', 'hintuan', 300, -20.2, { line: 'LRT-1' }),
      { routeOf: train('LRT-1') },
    ],
  ];
  for (const [what, s, options] of cases) {
    const r = uncut(s, options);
    assert.deepEqual(r.besideIds, [], `${what}: no beside stretch`);
    assert.deepEqual(r.problems, [], `${what}: no problem`);
    assert.equal(r.warnings.length, 1, `${what}: ${r.warnings.join(' | ')}`);
  }
});

// A box may say its bound, and a station its entry points (ADR 0021). good()'s one direction goes
// east.

/** good() with Mid's box bound, and `more` hotspots; linked to the boxes of `links`. */
const bounded = (bound, { more = [], links = [] } = {}) => {
  const m = good();
  m.stops[1] = { ...m.stops[1], bound };
  m.stops.push(...more);
  m.links = links.map((stop_id) => ({ route_variant_id: 'd', stop_id, stop_sequence: 20 }));
  return m;
};
/** The same road the other way, so a Westbound box has a route going its way. */
const backWest = (links = ['Mid']) => ({
  variant: direction(road(0, 1000).reverse(), {
    id: 'back',
    direction_name: 'East → West',
    reversed: true,
  }),
  links: links.map((stop_id) => ({ route_variant_id: 'back', stop_id, stop_sequence: 20 })),
});
const withBackWest = (m, links) => {
  const back = backWest(links);
  return { ...m, variants: [...m.variants, back.variant], links: [...m.links, ...back.links] };
};

test('a box skipped by its bound warns of nothing; a direction linked to it the other way does', () => {
  const skipped = checkMapData(withBackWest(bounded('Westbound')));
  assert.deepEqual([skipped.problems, skipped.warnings], [[], []]);
  assert.equal(skipped.notes.length, 1);
  assert.match(
    skipped.notes[0],
    /^"Mid": 1 direction\(s\) go the other way past its Westbound box and stop at no other box of it: West – East · West → East$/,
  );
  const linked = checkMapData(withBackWest(bounded('Westbound', { links: ['Mid'] })));
  assert.deepEqual(linked.problems, []);
  assert.equal(linked.warnings.length, 1, linked.warnings.join(' | '));
  assert.match(
    linked.warnings[0],
    /West → East: linked to "Mid", whose box is Westbound, but its line goes the other way past it/,
  );
  // Going its way it is owed the link, as with no bound.
  const owed = checkMapData(bounded('Eastbound')).warnings;
  assert.equal(owed.length, 1);
  assert.match(owed[0], /passes "Mid" but is not linked/);
  assert.deepEqual(checkMapData(bounded('Eastbound', { links: ['Mid'] })).warnings, []);
});

test('a direction linked beside a box bound the other way is a warning that says so', () => {
  const beside = stop('Beside', 'hintuan', 300, -26, { bound: 'Westbound' });
  const m = good();
  m.stops.push(beside);
  m.links.push({ route_variant_id: 'd', stop_id: 'Beside', stop_sequence: 12 });
  const said = checkMapData(m).warnings.filter((w) => w.includes('linked to "Beside"'));
  assert.equal(said.length, 1);
  assert.match(said[0], /whose box is Westbound, but its line goes the other way/);
});

test('a place lost warns: a direction skips one box and is not linked to the other it is owed', () => {
  // Mid's other box, on the right of the road going east: beside the line, a stop once Mid's is skipped.
  const other = stop('Mid B', 'hintuan', 500, -26, { informal: 'Mid' });
  const halfSaved = checkMapData(withBackWest(bounded('Westbound', { more: [other] })));
  assert.deepEqual(halfSaved.problems, []);
  assert.equal(halfSaved.warnings.length, 1, halfSaved.warnings.join(' | '));
  assert.match(
    halfSaved.warnings[0],
    /West → East: no longer stops at "Mid": it goes the other way past the place's Westbound box, and is not linked to the box it stops beside/,
  );
  const saved = bounded('Westbound', { more: [other], links: ['Mid B'] });
  assert.deepEqual(checkMapData(withBackWest(saved)).warnings, []);
  // With no bound the place is passed, and the other box owes nothing.
  assert.deepEqual(checkMapData(bounded(null, { more: [other], links: ['Mid'] })).warnings, []);
});

test('a bound no saved route goes is a warning', () => {
  const r = checkMapData(bounded('Westbound'));
  assert.deepEqual(r.warnings, [
    'the box of "Mid" is Westbound, but no saved route goes Westbound past it',
  ]);
});

test('a line past a bounded box both ways, and one that starts there the other way, are notes', () => {
  // Out along the road and back along it, 10 m north, to a terminal by the start.
  const m = bounded('Westbound', { links: ['Mid'] });
  const back = road(0, 1000).reverse();
  m.variants = [direction([...road(0, 1000), ...back.map(([x]) => [x, at(0, 10)[1]])])];
  m.stops[2] = stop('East', 'terminal', 0, 60);
  const both = checkMapData(m);
  assert.deepEqual(both.warnings, []);
  assert.match(both.notes.join('\n'), /passes the Westbound box of "Mid" both ways/);

  const s = withBackWest(good());
  s.stops[0] = { ...s.stops[0], bound: 'Westbound' };
  const start = checkMapData(s);
  assert.deepEqual(start.warnings, []);
  assert.equal(
    start.notes.filter((n) => /Westbound box of "West" going the other/.test(n)).length,
    1,
  );
});

test('an ikot linked to a terminal bound the other way is a warning; a tick on any other route is none', () => {
  // The loop goes east past A, then north past B.
  const loop = loopMap();
  loop.stops[0] = stop('A', 'terminal', 100, 0, { bound: 'Westbound' });
  assert.match(checkMapData(loop).warnings.join('\n'), /linked to "A", whose box is Westbound/);
  const ticked = bounded(null, {
    more: [stop('Garage', 'terminal', 700, 0, { bound: 'Westbound' })],
    links: ['Mid', 'Garage'],
  });
  assert.deepEqual(checkMapData(withBackWest(ticked)).warnings, []);
});

test("a station's entry points: a bound left out, one far off and one marked twice are warnings", () => {
  const station = (line, entries) => {
    const m = good();
    const entry_points = entries.map(([bound, eastM, northM]) => ({
      bound,
      at: at(eastM, northM),
    }));
    // Off the jeep's road, so that no link is owed.
    m.stops.push(stop('EDSA', 'hintuan', 700, 500, { line, entry_points }));
    return checkMapData(m).warnings;
  };
  assert.deepEqual(station('LRT-1', []), []);
  assert.deepEqual(station('LRT-1', [['Both', 720, 500]]), []);
  const twoSides = [
    ['Northbound', 720, 500],
    ['Southbound', 720, 500],
  ];
  assert.deepEqual(station('LRT-1', twoSides), []);
  assert.deepEqual(station('LRT-1', twoSides.slice(0, 1)), [
    'station "EDSA" has no entry point for Southbound',
  ]);
  // 15 m of box and 200 m more.
  assert.deepEqual(station('LRT-1', [['Both', 915, 500]]), [
    'station "EDSA": entry point 1 (Both) is 200 m from its box',
  ]);
  assert.deepEqual(station('LRT-1', [...twoSides, ['Southbound', 723, 500]]), [
    'station "EDSA": entry points 2 and 3 (Southbound) are within 5 m of each other',
  ]);
});

test('the publish run on made-up reads: a stale link beside a box bound the other way stops no index', () => {
  // As after a route draft kept over the box's new bound. The older indexes carry no bound.
  const m = good();
  m.variants[0].confidence = 'drawn';
  m.stops.push(
    stop('Beside', 'hintuan', 300, -26, { bound: 'Westbound' }),
    stop('EDSA', 'hintuan', 700, 500, { line: 'LRT-1' }),
  );
  m.links.push({ route_variant_id: 'd', stop_id: 'Beside', stop_sequence: 12 });
  const entrance = { stop_id: 'EDSA', position: 1, bound: 'Both' };
  const point = { type: 'Point', coordinates: at(720, 500) };
  const { root, data } = runPublish(tablesOf(m, [{ ...entrance, point }]));
  try {
    const stopsOf = (name) => JSON.parse(readFileSync(join(data, name), 'utf8')).stops;
    const facts = (name) => stopsOf(name).flatMap((s) => [s.bound, ...(s.entry_points ?? [])]);
    const written = facts('index.v6.json').filter(Boolean);
    assert.deepEqual([written[0], written[1].bound, written.length], ['Westbound', 'Both', 2]);
    const report = (name) => {
      const { file, problems } = readPublished(join(data, name));
      const r = checkMapData(file);
      return { ...r, problems: [...problems, ...r.problems] };
    };
    for (const name of ['v6', 'v5', 'v4', 'v3']
      .map((v) => `index.${v}.json`)
      .concat('index.json')) {
      const r = report(name);
      assert.deepEqual(r.problems, [], name);
      assert.match(r.warnings.join('\n'), /linked to "Beside", whose box is Westbound/, name);
      if (name !== 'index.v6.json') assert.deepEqual(facts(name).filter(Boolean), [], name);
    }
    // A stretch the publish did owe is still a problem in every index: the box serves this way.
    const v6 = JSON.parse(readFileSync(join(data, 'index.v6.json'), 'utf8'));
    v6.stops.find((s) => s.id === 'Beside').bound = 'Eastbound';
    writeFileSync(join(data, 'index.v6.json'), JSON.stringify(v6));
    for (const name of ['index.v6.json', 'index.v5.json', 'index.json'])
      assert.match(report(name).problems.join('\n'), /has no beside stretch for it/, name);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a line drawn from the far end is read the way it is ridden', () => {
  const m = bounded('Eastbound', { links: ['Mid'] });
  m.variants = [direction(road(0, 1000).reverse())];
  const r = checkMapData(m);
  assert.deepEqual(r.warnings, []);
  assert.doesNotMatch(r.notes.join('\n'), /Mid/);
});

test('a bound is used by a line beside its box, not by a road square across it nor a train overhead', () => {
  const unused = /no saved route goes \w+ past it/;
  const beside = good();
  beside.stops.push(stop('Beside', 'hintuan', 300, -26, { bound: 'Eastbound' }));
  beside.links.push({ route_variant_id: 'd', stop_id: 'Beside', stop_sequence: 12 });
  assert.deepEqual(checkMapData(beside).warnings, []);
  // The road runs due east, so the Northbound box stays a stop of it.
  const across = checkMapData(bounded('Northbound', { links: ['Mid'] })).warnings;
  assert.equal(across.length, 1);
  assert.match(across[0], unused);
  // A train goes west over the jeep's box, which it neither stops at nor loses.
  const under = stationEnds(bounded('Westbound'));
  under.variants = [
    direction(road(0, 1000).reverse(), { reversed: true, route: train('LRT-1') }),
    direction(road(0, 1000), { id: 'east', route: train('LRT-1') }),
  ];
  const r = checkMapData(under);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], unused);
  assert.doesNotMatch(r.notes.join('\n'), /Mid/);
});

test('a place is not lost where another of its boxes is linked, where it is an end, or where it is owed', () => {
  const isLost = (m) => /stop at no other box of it/.test(checkMapData(m).notes.join('\n'));
  const other = stop('Mid B', 'hintuan', 500, -26, { informal: 'Mid' });
  assert.equal(isLost(bounded('Westbound')), true);
  assert.equal(isLost(bounded('Westbound', { more: [other], links: ['Mid B'] })), false);
  assert.equal(isLost(bounded('Westbound', { more: [other] })), false, 'owed: a warning, once');
  const atTheEnd = stop('East B', 'hintuan', 900, 0, { informal: 'East', bound: 'Westbound' });
  assert.equal(isLost(bounded(null, { more: [atTheEnd], links: ['Mid'] })), false);
});

test('a box the line skips cuts no ride for the other box of its place', () => {
  // Mid B is 5.2 m off on the left: near enough to link, too far to cut a ride at.
  const other = stop('Mid B', 'hintuan', 500, 20.2, { informal: 'Mid' });
  const uncutWith = (bound, links) => {
    const m = bounded(bound, { more: [other], links });
    const { hotspots } = asModel(m);
    const { pass, passKey } = linePass(toDirection(m.variants[0]), passBoxes(hotspots));
    m.variants[0] = { ...m.variants[0], pass, passKey };
    return checkMapData(m).warnings.filter((w) => /linked to "Mid".*prices no ride to it/.test(w));
  };
  assert.equal(uncutWith('Westbound', ['Mid B']).length, 1);
  assert.equal(uncutWith('Eastbound', ['Mid', 'Mid B']).length, 0);
});

test('an entry point of a bound its box cannot have is a warning', () => {
  const warned = (line, bound) => {
    const m = good();
    const entry_points = [{ bound, at: at(700, 500) }];
    m.stops.push(stop('EDSA', 'hintuan', 700, 500, { line, entry_points }));
    return checkMapData(m).warnings.filter((w) => w.includes(`entry point 1 says ${bound}`)).length;
  };
  assert.deepEqual(
    [
      warned('LRT-1', 'Upbound'),
      warned('LRT-1', 'Eastbound'),
      warned('PRFS', 'Northbound'),
      warned(null, 'Both'),
    ],
    [1, 1, 1, 1],
  );
  assert.deepEqual([warned('LRT-1', 'Northbound'), warned('PRFS', 'Both')], [0, 0]);
});
