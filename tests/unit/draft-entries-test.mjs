// What the Drafts panel lists (src/features/studio/panels/draft-entries.ts) and what a held route's
// draft is read out as (drafted-route.ts): whose each draft is, never by an id, the ends the right
// way round for a way back, and a draft that cannot be read still listed.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { newRouteState, routePayloadOf } from '../../src/features/studio/data/route-draft-state.ts';
import { draftEntries } from '../../src/features/studio/panels/draft-entries.ts';
import { draftedRouteOf } from '../../src/features/studio/panels/drafted-route.ts';

const NOW = Date.parse('2026-12-20T12:00:00Z');
const PLACES = new Map([
  ['tala', 'Tala'],
  ['fairview', 'SM Fairview'],
]);
const A = [121.04, 14.7];
const B = [121.05, 14.7];

const way = (id, reversed, coordinates, points = []) => ({
  id,
  reversed,
  control_points: points,
  segments: [],
  shape: coordinates && { type: 'LineString', coordinates },
  overview: null,
  signboards: [],
  links: [],
});
const draftOf = (over = {}) => ({
  id: 'd',
  kind: 'route',
  subject_id: 'r',
  is_new: true,
  base_revision: null,
  revision: 1,
  status: 'draft',
  note: null,
  editor_id: 'me',
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T10:00:00Z',
  submitted_at: null,
  ...over,
});
const routeDraft = (directions, facts = {}, over = {}) => {
  const state = newRouteState('r');
  const route = { ...state.route, head_stop_id: 'tala', tail_stop_id: 'fairview', ...facts };
  return draftOf({ ...over, payload: routePayloadOf({ ...state, route, directions }) });
};
const list = (drafts, editors = new Map()) =>
  draftEntries(drafts, { places: PLACES, editors, userId: 'me', now: NOW });

test("the editor's own drafts stand apart, and another's says whose, never by an id", () => {
  const drafts = [
    routeDraft([way('out', false, [A, B])], { via: 'Zabarte' }),
    routeDraft([], {}, { id: 'anas', editor_id: 'ana' }),
    routeDraft([], {}, { id: 'unnamed', editor_id: 'a-user-id' }),
    routeDraft([], {}, { id: 'nobodys', editor_id: null }),
  ];
  const { yours, others } = list(drafts, new Map([['ana', 'Ana Reyes']]));
  assert.deepEqual(yours, [
    {
      id: 'd',
      name: 'Tala to SM Fairview',
      sign: { mode: 'jeepney', routeCode: null },
      detail: 'Via Zabarte · changed 2 hours ago',
    },
  ]);
  assert.deepEqual(
    others.map((entry) => entry.detail),
    [
      'Ana Reyes · changed 2 hours ago',
      'Another editor · changed 2 hours ago',
      'No editor now · changed 2 hours ago',
    ],
  );
});

test('a draft whose payload cannot be read is still listed', () => {
  const { yours } = list([draftOf({ payload: { version: 1 } })]);
  assert.equal(yours[0].name, 'Unnamed route');
  assert.equal(draftedRouteOf(draftOf({ payload: { version: 1 } }), PLACES), null);
});

test('a way back alone still starts at the Origin', () => {
  const back = draftedRouteOf(routeDraft([way('back', true, [B, A], [B, A])]), PLACES);
  assert.deepEqual([back.start, back.end], [A, B]);
  assert.match(back.size, /^2 points · 1\.\d km$/);
});

test('an ikot has one end, and its own name', () => {
  const facts = { is_loop: true, signboard: 'UP Ikot', head_stop_id: null, tail_stop_id: null };
  const ikot = draftedRouteOf(routeDraft([way('round', false, [A, B, A])], facts), PLACES);
  assert.equal(ikot.title, 'UP Ikot');
  assert.deepEqual([ikot.start, ikot.end], [A, null]);
});
