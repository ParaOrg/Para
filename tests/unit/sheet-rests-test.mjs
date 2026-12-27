// A studio sheet on a phone: where it rests once a finger lets it go (sheet-rests.ts), and what
// the small bar left of it says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restAfterPull } from '../../src/features/studio/common/sheet-rests.ts';
import { recordingsLine } from '../../src/features/studio/contributors/recordings-line.ts';
import { startPickerLine } from '../../src/features/studio/osm-routes/start-picker-line.ts';
import {
  boxWords,
  drawnWords,
  hotspotFormWords,
  routeFormWords,
  sourceWords,
} from '../../src/features/studio/panels/form-small-words.ts';
import { draftsWords, heldWords } from '../../src/features/studio/panels/panel-small-words.ts';

// A phone's map 800 tall: half shows 400, full 700.
const HALF = { from: 'half', had: 'half', hasFull: true, shownPx: 400, mapPx: 800 };
const FULL = { ...HALF, from: 'full', had: 'full', shownPx: 700 };
const SMALL = { ...HALF, from: 'small', shownPx: 76 };
const rest = (sheet, movedPx) => restAfterPull({ ...sheet, movedPx });

test('a sheet pulled down goes to half and then to its small bar, never away', () => {
  assert.equal(rest(FULL, 200), 'half');
  assert.equal(rest(HALF, 60), 'small');
  assert.equal(rest(HALF, 5000), 'small');
  assert.equal(rest(SMALL, 300), 'small');
});

test('a long pull down takes a full sheet to its bar in one go', () => {
  assert.equal(rest(FULL, 600), 'small');
});

test('a sheet pulled up goes to full; from the bar, to the height it had', () => {
  assert.equal(rest(HALF, -60), 'full');
  assert.equal(rest(SMALL, -60), 'half');
  assert.equal(rest({ ...SMALL, had: 'full' }, -60), 'full');
  assert.equal(rest(SMALL, -600), 'full');
});

test('one with no height over half stays at it, and comes back to it from the bar', () => {
  assert.equal(rest({ ...HALF, hasFull: false }, -300), 'half');
  assert.equal(rest({ ...SMALL, hasFull: false }, -600), 'half');
});

test('a finger that hardly moved pulls nothing', () => {
  for (const sheet of [HALF, FULL, SMALL]) {
    assert.equal(rest(sheet, 10), sheet.from);
    assert.equal(rest(sheet, -10), sheet.from);
  }
});

test('a drawing says how much is drawn and where it runs, or what there is to check', () => {
  const drawn = { points: 4, between: 'Aurora Boulevard to Tulay ng Kalayaan', source: null };
  assert.deepEqual(drawnWords(drawn), {
    title: '4 points',
    line: 'Aurora Boulevard to Tulay ng Kalayaan',
  });
  assert.equal(drawnWords({ ...drawn, points: 1 }).title, '1 point');
  assert.equal(
    drawnWords({ ...drawn, points: 0, between: null }).line,
    'Tap the map to start the line.',
  );
  const source = sourceWords(3, 'Cubao – Divisoria', 'OSM');
  assert.deepEqual(drawnWords({ ...drawn, source }), {
    title: '3 places to check',
    line: 'Cubao – Divisoria, from OSM',
  });
  assert.equal(sourceWords(0, 'Cubao – Divisoria', 'OSM'), null);
});

test('a box says its corners, and a hotspot its name or what it will be', () => {
  assert.deepEqual(boxWords(4, 'unsaved'), { title: '4 corners', line: 'Not saved' });
  const liwasan = { name: 'Liwasan', kind: 'hintuan', size: '4 corners', isPlacing: false };
  assert.deepEqual(hotspotFormWords(liwasan), { title: 'Liwasan', line: 'Hintuan · 4 corners' });
  assert.equal(hotspotFormWords({ ...liwasan, name: ' ' }).title, 'New hintuan');
});

test('a route says its ends, and an ikot its name', () => {
  const route = { origin: 'Cubao', destination: 'Philcoa', ikotName: null, vehicle: 'Bus' };
  assert.deepEqual(routeFormWords(route), { title: 'Cubao to Philcoa', line: 'Bus' });
  assert.equal(
    routeFormWords({ ...route, destination: null }).title,
    'Cubao to no destination yet',
  );
  assert.equal(
    routeFormWords({ ...route, origin: null, destination: null }).title,
    'Route details',
  );
  assert.equal(routeFormWords({ ...route, ikotName: 'UP Ikot' }).title, 'UP Ikot');
});

test('the drafts say whose they are, and that they are being read or were not', () => {
  assert.deepEqual(draftsWords({ counts: { yours: 1, others: 1 }, hasFailed: false }), {
    title: '2 drafts',
    line: '1 yours · 1 another editor’s',
  });
  assert.equal(draftsWords({ counts: { yours: 2, others: 0 }, hasFailed: false }).line, '2 yours');
  assert.equal(draftsWords({ counts: undefined, hasFailed: false }).line, 'Reading the drafts…');
  assert.equal(draftsWords({ counts: undefined, hasFailed: true }).line, 'Drafts didn’t load');
});

test('a held draft says who is changing it, by name where there is one', () => {
  const held = { state: 'other', name: 'Ana Reyes' };
  assert.equal(heldWords(held, 'Cubao to Philcoa').title, 'Being changed by Ana Reyes');
  assert.equal(
    heldWords({ ...held, name: null }, 'Cubao to Philcoa').title,
    'Being changed by another editor',
  );
  assert.equal(heldWords({ state: 'checking' }, 'Cubao to Philcoa').title, 'Cubao to Philcoa');
});

test('the recordings say how many the tab open has', () => {
  const now = {
    isSignedIn: true,
    tab: 'waiting',
    counts: { waiting: 5, used: 2, all: 7 },
    hasFailed: false,
  };
  assert.equal(recordingsLine(now), '5 waiting');
  assert.equal(recordingsLine({ ...now, tab: 'used' }), '2 used');
  assert.equal(recordingsLine({ ...now, tab: 'all' }), '7 recordings');
  assert.equal(recordingsLine({ ...now, counts: null }), 'Reading the recordings…');
});

test('a picker says what it found and how, or the route chosen in it', () => {
  const now = {
    words: { reading: 'Reading the routes…', failed: 'They did not load' },
    status: 'success',
    query: '',
    isAsked: true,
    found: 5,
    chosen: null,
  };
  assert.equal(startPickerLine(now), '5 near the map’s centre');
  assert.equal(startPickerLine({ ...now, query: 'cubao ' }), '5 found for “cubao”');
  assert.equal(startPickerLine({ ...now, chosen: 'Cubao – Divisoria' }), 'Cubao – Divisoria');
  assert.equal(startPickerLine({ ...now, status: 'error' }), 'They did not load');
});
