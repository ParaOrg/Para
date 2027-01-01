// What a usage note may hold (src/shared/lib/usage-note-schema.ts, docs/adr/0024): numbers with a
// ceiling, a date, a version and values from fixed lists, and nothing that could name a person or a
// place.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/usage-note-schema-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { usageNoteSchema } from '../../src/shared/lib/usage-note-schema.ts';
import { ANDROID_NOTE, WEBSITE_NOTE } from './fixtures/usage-notes.mjs';

const NOTES = [ANDROID_NOTE, WEBSITE_NOTE];
const isTaken = (note) => usageNoteSchema.safeParse(note).success;
const without = (note, field) => {
  const rest = { ...note };
  delete rest[field];
  return rest;
};

test('each source’s note is taken as it is', () => {
  for (const note of NOTES) assert.deepEqual(usageNoteSchema.parse(note), note);
});

test('no field takes a free word, a coordinate or an id', () => {
  const planted = [
    'cubao',
    'Quiapo',
    '',
    '14.5995',
    '14.5995,120.9842',
    '14-5995-121',
    14.5995,
    120.9842,
    -14.5995,
    'd5971c15-6f0e-4b0e-9d5e-0a1b2c3d4e5f',
    '203.0.113.7',
    ['cubao'],
    { lat: 14.5995 },
  ];
  for (const note of NOTES) {
    for (const field of Object.keys(ANDROID_NOTE)) {
      for (const value of planted) {
        assert.ok(!isTaken({ ...note, [field]: value }), `${note.source} ${field} ${value}`);
      }
    }
  }
});

test('an unknown field is dropped', () => {
  for (const note of NOTES) {
    const extra = { ...note, phoneId: 'd5971c15', lat: 14.5995, route: 'Cubao – Quiapo' };
    assert.deepEqual(usageNoteSchema.parse(extra), note);
  }
});

test('a count is a whole number from 0 to its ceiling', () => {
  const ceilings = {
    opens: 20,
    opensOffline: 20,
    trips: 20,
    tripsShort: 20,
    searches: 20,
    searchesNone: 20,
    nearEmpty: 20,
    refused: 50,
  };
  const most = { ...ANDROID_NOTE, opens: 20, searches: 20 };
  for (const [field, ceiling] of Object.entries(ceilings)) {
    const part = { ...most, opensOffline: 0, nearEmpty: 0, searchesNone: 0 };
    assert.ok(isTaken({ ...part, [field]: ceiling }), field);
    for (const wrong of [ceiling + 1, -1, 1.5, '1', true, null]) {
      assert.ok(!isTaken({ ...part, [field]: wrong }), `${field} ${wrong}`);
    }
  }
  for (const field of ['trips', 'tripsShort', 'searches', 'nearEmpty']) {
    assert.ok(isTaken({ ...WEBSITE_NOTE, [field]: 20 }), field);
    assert.ok(!isTaken({ ...WEBSITE_NOTE, [field]: 21 }), field);
  }
});

test('the app’s note has an open, and the website’s has at most one', () => {
  const none = { ...ANDROID_NOTE, opens: 0, opensOffline: 0, nearEmpty: 0 };
  assert.ok(!isTaken(none));
  assert.ok(isTaken({ ...none, opens: 1 }));
  assert.ok(!isTaken({ ...WEBSITE_NOTE, opens: 2 }));
});

test('a part is no more than its whole, but for the website’s empty routes near', () => {
  const pairs = [
    [ANDROID_NOTE, 'searchesNone', 'searches'],
    [ANDROID_NOTE, 'opensOffline', 'opens'],
    [ANDROID_NOTE, 'nearEmpty', 'opens'],
    [WEBSITE_NOTE, 'searchesNone', 'searches'],
  ];
  for (const [note, part, whole] of pairs) {
    assert.ok(isTaken({ ...note, [part]: note[whole] }), part);
    assert.ok(!isTaken({ ...note, [part]: note[whole] + 1 }), part);
  }
  assert.ok(isTaken({ ...WEBSITE_NOTE, opens: 0, nearEmpty: 1 }));
});

test('a field the website doesn’t send is refused from it', () => {
  const appOnly = ['opensOffline', 'refused', 'isStale', 'isWeekFirst', 'firstDay'];
  for (const field of appOnly) {
    assert.ok(!isTaken({ ...WEBSITE_NOTE, [field]: ANDROID_NOTE[field] }), field);
  }
});

test('only the map’s load and the first day may be left out', () => {
  for (const note of NOTES) {
    for (const field of Object.keys(note)) {
      const isOptional = field === 'mapLoad' || field === 'firstDay';
      assert.equal(isTaken(without(note, field)), isOptional, `${note.source} ${field}`);
    }
  }
});

test('the map’s load and the first day come from their lists', () => {
  for (const mapLoad of ['2', '4', '8', '15', '30', 'none']) {
    for (const note of NOTES) assert.ok(isTaken({ ...note, mapLoad }), mapLoad);
  }
  for (const firstDay of ['none', 'routes', 'trip']) {
    assert.ok(isTaken({ ...ANDROID_NOTE, firstDay }), firstDay);
  }
  for (const mapLoad of ['3', 4, null]) assert.ok(!isTaken({ ...ANDROID_NOTE, mapLoad }));
  assert.ok(!isTaken({ ...ANDROID_NOTE, firstDay: 'route' }));
});

test('a version is the app’s numbers or the website’s build id, never the other’s', () => {
  const takes = (note, version) => isTaken({ ...note, version });
  for (const version of ['0.1.0', '123.123.123']) assert.ok(takes(ANDROID_NOTE, version), version);
  for (const version of ['a1b2c3d4e5', '0123456789abcdef'])
    assert.ok(takes(WEBSITE_NOTE, version), version);
  for (const version of ['a1b2c3d4e5', '0.1', '1.2.3.4', '1234.0.0', '0.1.0\n', '0.1.0-cubao'])
    assert.ok(!takes(ANDROID_NOTE, version), version);
  for (const version of ['0.1.0', 'a1b2c3d4e', '0123456789abcdef0', 'A1B2C3D4E5', 'a1b2c3d4e5\n'])
    assert.ok(!takes(WEBSITE_NOTE, version), version);
});

test('a day is a real date, and the shape and the source are known ones', () => {
  const real = ['2027-02-28', '2028-02-29'];
  const wrong = ['2027-02-30', '2027-02-29', '2027-2-3', '2027-02-03T10:00', '20270203', 20270203];
  for (const note of NOTES) {
    for (const day of real) assert.ok(isTaken({ ...note, day }), day);
    for (const day of wrong) assert.ok(!isTaken({ ...note, day }), String(day));
    for (const schema of [0, 2, '1']) assert.ok(!isTaken({ ...note, schema }), String(schema));
    for (const source of ['iphone', 'studio']) assert.ok(!isTaken({ ...note, source }), source);
  }
});
