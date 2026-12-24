import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hotspotToEdit } from '../../src/features/studio/data/hotspot-to-edit.ts';
import { hotspotsOfRows } from '../../src/features/studio/data/hotspots-read.ts';

const ring = [
  [121, 14],
  [121.001, 14],
  [121.001, 14.001],
  [121, 14],
];
const approved = {
  id: 'h1',
  name: 'Tala Terminal',
  informal: 'Tala',
  aliases: [],
  kind: 'terminal',
  point: { type: 'Point', coordinates: [121.0005, 14.0005] },
  area: { type: 'Polygon', coordinates: [ring] },
  note: null,
  createdAt: '2026-10-01T00:00:00Z',
  line: null,
};
const draftOf = (stop, links, editor_id = 'me') => ({
  editor_id,
  payload: { version: 1, stop, links },
});

test('with no draft, Edit opens the approved box and its approved links', () => {
  assert.deepEqual(hotspotToEdit(approved, null, 'me'), {
    hotspot: approved,
    linkedDirectionIds: null,
  });
});

test("with the editor's draft, Edit opens the draft's names, outline and links", () => {
  const moved = [ring.map(([lng, lat]) => [lng + 0.001, lat])];
  const opened = hotspotToEdit(
    approved,
    draftOf(
      {
        name: 'Tala Terminal B',
        informal: 'Tala',
        aliases: ['Bagong Silang'],
        kind: 'terminal',
        note: 'by the market',
        area: { type: 'Polygon', coordinates: moved },
        point: { type: 'Point', coordinates: [121.0015, 14.0005] },
        line: null,
      },
      [{ route_variant_id: 'v1', stop_sequence: 0 }],
    ),
    'me',
  );
  assert.equal(opened.hotspot.name, 'Tala Terminal B');
  assert.deepEqual(opened.hotspot.aliases, ['Bagong Silang']);
  assert.equal(opened.hotspot.note, 'by the market');
  assert.deepEqual(opened.hotspot.area.coordinates, moved);
  assert.equal(opened.hotspot.id, 'h1');
  assert.equal(opened.hotspot.createdAt, approved.createdAt);
  assert.deepEqual(opened.linkedDirectionIds, ['v1']);
});

test("another editor's draft is not started from: the approved box and links stand", () => {
  const theirs = draftOf(stopOf({ name: 'Theirs' }), [{ route_variant_id: 'v1' }], 'someone-else');
  assert.deepEqual(hotspotToEdit(approved, theirs, 'me'), {
    hotspot: approved,
    linkedDirectionIds: null,
  });
});

test('a draft that is not a box throws, for the query to report', () => {
  assert.throws(() => hotspotToEdit(approved, draftOf({ name: 'x' }, []), 'me'));
});

const stopOf = (over = {}) => {
  const { name, informal, aliases, kind, note, area, point } = approved;
  return { name, informal, aliases, kind, note, area, point, line: null, ...over };
};
const entrance = (bound, lng) => ({ bound, point: { type: 'Point', coordinates: [lng, 14] } });

test("a draft's bound and entry points are what Edit opens", () => {
  const draft = draftOf(stopOf({ bound: 'Southbound' }), []);
  draft.payload.entry_points = [entrance('Both', 121), entrance('Northbound', 121.001)];
  const saved = { ...approved, bound: 'Northbound', entryPoints: [{ bound: 'Both', at: [1, 1] }] };
  const { hotspot } = hotspotToEdit(saved, draft, 'me');
  assert.equal(hotspot.bound, 'Southbound');
  assert.deepEqual(hotspot.entryPoints, [
    { bound: 'Both', at: [121, 14] },
    { bound: 'Northbound', at: [121.001, 14] },
  ]);
});

test('the station line set in a draft is what Edit opens, and so is one taken off', () => {
  const lineOf = (saved, drafted) =>
    hotspotToEdit({ ...approved, line: saved }, draftOf(stopOf({ line: drafted }), []), 'me')
      .hotspot.line;
  assert.equal(lineOf(null, 'EDSA-C'), 'EDSA-C');
  assert.equal(lineOf('EDSA-C', null), null);
});

test('a draft from before them opens with the saved bound and entry points', () => {
  const saved = { ...approved, bound: 'Northbound', entryPoints: [{ bound: 'Both', at: [1, 1] }] };
  const { hotspot } = hotspotToEdit(saved, draftOf(stopOf(), []), 'me');
  assert.equal(hotspot.bound, 'Northbound');
  assert.deepEqual(hotspot.entryPoints, saved.entryPoints);
});

test('a draft that takes them off opens with none', () => {
  const draft = draftOf(stopOf({ bound: null }), []);
  draft.payload.entry_points = [];
  const saved = { ...approved, bound: 'Northbound', entryPoints: [{ bound: 'Both', at: [1, 1] }] };
  const { hotspot } = hotspotToEdit(saved, draft, 'me');
  assert.equal('bound' in hotspot || 'entryPoints' in hotspot, false);
});

test("a station's entry points are read in the editor's order, and unreadable ones as none", () => {
  const row = { ...approved, created_at: approved.createdAt, status: 'approved' };
  const read = (stop_entry_point) => hotspotsOfRows([{ ...row, stop_entry_point }])[0].entryPoints;
  const second = { position: 2, ...entrance('Northbound', 121.001) };
  assert.deepEqual(read([second, { position: 1, ...entrance('Both', 121) }]), [
    { bound: 'Both', at: [121, 14] },
    { bound: 'Northbound', at: [121.001, 14] },
  ]);
  for (const none of [[], undefined, [{ ...second, bound: 'Up' }]])
    assert.equal(read(none), undefined);
});
