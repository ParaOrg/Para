// The studio's OSM routes page (src/features/studio/osm-routes/, .scratch/osm-routes-page): the
// table's search and filters, its counts, its sort, its pages, its address and its days.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/osm-table-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  formatDay,
  isDay,
  manilaDayOf,
  manilaDayOfTimestamp,
  monthWeeks,
} from '../../src/features/studio/osm-routes/osm-dates.ts';
import {
  queryFromSearch,
  searchWithQuery,
} from '../../src/features/studio/osm-routes/osm-table-address.ts';
import {
  inParaCounts,
  modeCounts,
  needsWorkCounts,
  networkCounts,
} from '../../src/features/studio/osm-routes/osm-facet-counts.ts';
import {
  editedBounds,
  filterRoutes,
  matchesSearch,
} from '../../src/features/studio/osm-routes/osm-table-filter.ts';
import { PAGE_SIZE, pageOf } from '../../src/features/studio/osm-routes/osm-table-paging.ts';
import {
  DEFAULT_QUERY,
  hasFilters,
  withoutFilters,
} from '../../src/features/studio/osm-routes/osm-table-query.ts';
import { nextSort, sortRoutes } from '../../src/features/studio/osm-routes/osm-table-sort.ts';
import { osmTableView } from '../../src/features/studio/osm-routes/osm-table-view.ts';

const TODAY = '2026-12-01';

const route = (fields) => ({
  id: 1,
  kind: 'jeepney',
  ref: '',
  name: '',
  from: '',
  to: '',
  network: '',
  operator: '',
  version: 1,
  lastEdit: '2026-11-28',
  gapCount: 0,
  stopCount: 10,
  isClipped: false,
  coarse: [],
  ...fields,
});

const ROUTES = [
  route({
    id: 11,
    ref: 'T205',
    name: 'Bagong Silang – SM Fairview',
    network: 'LTFRB',
    gapCount: 2,
  }),
  route({
    id: 12,
    kind: 'bus',
    ref: 'Q1',
    name: 'QCity Bus Route 1',
    network: 'QCity Bus',
    lastEdit: '2026-11-27',
  }),
  route({
    id: 13,
    kind: 'uv',
    ref: 'N12',
    name: 'SM Fairview – Ayala',
    operator: 'Ayala Transport',
    stopCount: 0,
    lastEdit: '2026-08-01',
  }),
  route({
    id: 14,
    kind: 'rail',
    ref: 'LRT-1',
    name: 'LRT Line 1',
    network: 'LRMC',
    lastEdit: '2025-06-30',
    isClipped: true,
  }),
  route({
    id: 15,
    name: 'Cubao – Divisoria vía España',
    from: 'Cubao',
    to: 'Divisoria',
    network: 'LTFRB',
    lastEdit: '2026-11-15',
  }),
];
const query = (fields) => ({ ...DEFAULT_QUERY, ...fields });
const ids = (routes) => routes.map((r) => r.id);

test('the search finds a name, ref, from, to, operator or relation id, case and accents aside', () => {
  const find = (search) => ids(ROUTES.filter((r) => matchesSearch(r, search)));
  assert.deepEqual(find('t205'), [11]);
  assert.deepEqual(find('espana'), [15], 'accents aside');
  assert.deepEqual(find('divisoria cubao'), [15], 'every word, in any order');
  assert.deepEqual(find('ayala transport'), [13], 'the operator');
  assert.deepEqual(find('r14'), [14], 'a relation id');
  assert.deepEqual(find('  '), ids(ROUTES), 'an empty search keeps every route');
});

test('the filters keep what they say: mode, last edited, needs work and network', () => {
  const keep = (fields) => ids(filterRoutes(ROUTES, query(fields), TODAY));
  assert.deepEqual(keep({ mode: 'bus' }), [12]);
  assert.deepEqual(keep({ edited: { kind: 'preset', preset: '30d' } }), [11, 12, 15]);
  assert.deepEqual(keep({ edited: { kind: 'preset', preset: 'year' } }), [11, 12, 13, 15]);
  assert.deepEqual(
    keep({ edited: { kind: 'range', from: '2026-08-01', to: '2026-11-15' } }),
    [13, 15],
    'both ends kept',
  );
  assert.deepEqual(keep({ needsWork: ['gaps'] }), [11]);
  assert.deepEqual(keep({ needsWork: ['no-stops', 'clipped'] }), [13, 14], 'any reason chosen');
  assert.deepEqual(keep({ networks: ['LTFRB', 'LRMC'] }), [11, 14, 15]);
  assert.deepEqual(keep({ networks: [''] }), [13], 'no network is a network of its own');
});

test('each count leaves its own facet out, and follows the others', () => {
  const ltfrb = query({ networks: ['LTFRB'], mode: 'bus' });
  assert.deepEqual(modeCounts(ROUTES, ltfrb, TODAY), {
    all: 2,
    jeepney: 2,
    uv: 0,
    bus: 0,
    rail: 0,
  });
  assert.deepEqual(needsWorkCounts(ROUTES, query({ needsWork: ['gaps'] }), TODAY), {
    gaps: 1,
    'no-stops': 1,
    clipped: 1,
  });
  assert.deepEqual(networkCounts(ROUTES, query({ mode: 'jeepney' }), TODAY), [
    { network: 'LTFRB', count: 2 },
  ]);
  assert.deepEqual(
    networkCounts(ROUTES, query({ mode: 'rail', networks: ['QCity Bus'] }), TODAY),
    [
      { network: 'LRMC', count: 1 },
      { network: 'QCity Bus', count: 0 },
    ],
    'a chosen network stays listed, at 0',
  );
});

test('the presets count back from today in Manila, today one of their days', () => {
  assert.deepEqual(editedBounds({ kind: 'preset', preset: '30d' }, TODAY), {
    from: '2026-11-02',
    to: TODAY,
  });
  assert.deepEqual(editedBounds({ kind: 'preset', preset: '90d' }, TODAY), {
    from: '2026-09-03',
    to: TODAY,
  });
  assert.equal(editedBounds({ kind: 'any' }, TODAY), null);
});

test('the sort is the column’s, then by name and id; blank refs go last either way', () => {
  const sorted = (key, direction) => ids(sortRoutes(ROUTES, { key, direction }));
  assert.deepEqual(sorted('edited', 'desc'), [11, 12, 15, 13, 14]);
  assert.deepEqual(sorted('edited', 'asc'), [14, 13, 15, 12, 11]);
  assert.deepEqual(sorted('ref', 'asc'), [14, 13, 12, 11, 15]);
  assert.deepEqual(sorted('ref', 'desc'), [11, 12, 13, 14, 15]);
  assert.deepEqual(sorted('gaps', 'desc')[0], 11);
  assert.deepEqual(nextSort({ key: 'edited', direction: 'desc' }, 'edited'), {
    key: 'edited',
    direction: 'asc',
  });
  assert.deepEqual(nextSort({ key: 'edited', direction: 'desc' }, 'name'), {
    key: 'name',
    direction: 'asc',
  });
  assert.deepEqual(nextSort({ key: 'name', direction: 'asc' }, 'gaps').direction, 'desc');
});

test('a page holds 50 rows; a page past the last shows the last', () => {
  const rows = Array.from({ length: 214 }, (_, i) => i);
  assert.equal(PAGE_SIZE, 50);
  const first = pageOf(rows, 1);
  assert.deepEqual([first.first, first.last, first.total, first.pageCount], [1, 50, 214, 5]);
  const last = pageOf(rows, 9);
  assert.deepEqual([last.page, last.first, last.last, last.rows.length], [5, 201, 214, 14]);
  const none = pageOf([], 3);
  assert.deepEqual([none.page, none.first, none.last, none.pageCount], [1, 0, 0, 1]);
});

test('the view says how many routes of the mode the filters hide', () => {
  const view = osmTableView(ROUTES, query({ mode: 'jeepney', needsWork: ['clipped'] }), TODAY);
  assert.equal(view.page.total, 0);
  assert.equal(view.hiddenCount, 2);
});

test('the address holds the table, and reads back the same', () => {
  const table = query({
    search: 'cubao',
    mode: 'uv',
    edited: { kind: 'range', from: '2026-09-01', to: '2026-11-30' },
    needsWork: ['gaps', 'clipped'],
    networks: ['LTFRB, NCR', 'LRMC'],
    inPara: ['yes', 'no'],
    sort: { key: 'name', direction: 'desc' },
    page: 3,
    routeId: 14820931,
  });
  const search = searchWithQuery('?view=osm-routes', table);
  assert.match(search, /^\?view=osm-routes&/, 'the page’s own parameter stays');
  assert.match(search, /&in-para=yes%2Cno&/);
  assert.deepEqual(queryFromSearch(search), table);
  assert.equal(searchWithQuery('?view=osm-routes&q=x&page=2', DEFAULT_QUERY), '?view=osm-routes');
  assert.deepEqual(queryFromSearch('?edited=90d&sort=-gaps').edited, {
    kind: 'preset',
    preset: '90d',
  });
});

test('an address that makes no sense reads as the defaults', () => {
  assert.equal(queryFromSearch('?route=0').routeId, null, 'no relation is 0');
  assert.equal(queryFromSearch('?route=007').routeId, null);
  const read = queryFromSearch(
    '?mode=ferry&edited=2026-13-01..2026-11-30&work=gaps,soon&in-para=maybe,no&sort=-colour&page=0&route=r12',
  );
  assert.deepEqual(read, { ...DEFAULT_QUERY, needsWork: ['gaps'], inPara: ['no'] });
  assert.deepEqual(queryFromSearch('?edited=2026-11-30..2026-09-01').edited, {
    kind: 'range',
    from: '2026-09-01',
    to: '2026-11-30',
  });
  assert.equal(hasFilters(query({ mode: 'bus' })), false, 'the mode tab is no filter');
  assert.deepEqual(
    withoutFilters(query({ mode: 'bus', search: 'x', page: 4 })),
    query({ mode: 'bus' }),
  );
});

test('days are Manila’s and read "28 Nov 2026"', () => {
  assert.equal(formatDay('2026-11-28'), '28 Nov 2026');
  assert.equal(formatDay('2026-01-05'), '5 Jan 2026');
  assert.equal(manilaDayOf(new Date('2026-11-30T16:30:00Z')), '2026-12-01');
  assert.equal(manilaDayOfTimestamp('2026-11-23T21:21:17Z'), '2026-11-24');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(isDay('2026-02-29'), false);
  assert.equal(isDay('2028-02-29'), true);
  const november = monthWeeks('2026-11-17');
  assert.equal(november[0][0], '2026-11-01', 'November 2026 starts on a Sunday');
  assert.equal(november.at(-1).filter(Boolean).at(-1), '2026-11-30');
  assert.ok(november.every((week) => week.length === 7));
});

test('In Para keeps the routes drawn in Para, or not, and counts each under the other filters', () => {
  const drawn = new Map([[11, [{ routeId: 'a', name: 'Cubao – Divisoria' }]]]);
  const ids = (routes) => routes.map((r) => r.id);
  const all = ids(ROUTES);
  assert.deepEqual(ids(filterRoutes(ROUTES, query({ inPara: ['yes'] }), TODAY, drawn)), [11]);
  assert.deepEqual(
    ids(filterRoutes(ROUTES, query({ inPara: ['no'] }), TODAY, drawn)),
    all.filter((id) => id !== 11),
  );
  assert.deepEqual(ids(filterRoutes(ROUTES, query({ inPara: ['yes', 'no'] }), TODAY, drawn)), all);
  assert.deepEqual(
    ids(filterRoutes(ROUTES, query({ inPara: ['yes'] }), TODAY, null)),
    all,
    'until the links are read the filter is not applied (the table waits instead)',
  );
  assert.deepEqual(inParaCounts(ROUTES, query({ inPara: ['no'] }), TODAY, drawn), {
    yes: 1,
    no: ROUTES.length - 1,
  });
  assert.equal(hasFilters(query({ inPara: ['yes'] })), true);
  const ready = osmTableView(ROUTES, query({}), TODAY, { status: 'ready', drawn });
  assert.deepEqual(ready.facetCounts.inPara, {
    status: 'ready',
    counts: { yes: 1, no: ROUTES.length - 1 },
  });
  const loading = osmTableView(ROUTES, query({ inPara: ['yes'] }), TODAY);
  assert.deepEqual(loading.facetCounts.inPara, { status: 'loading' });
});
