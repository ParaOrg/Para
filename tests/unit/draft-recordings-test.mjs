import assert from 'node:assert/strict';
import { test } from 'node:test';

import { recordUses } from '../../src/features/studio/contributors/actions/record-uses.ts';
import {
  RecordingsUnreadError,
  forgetDraftUses,
} from '../../src/features/studio/data/draft-recordings.ts';
import { drawnOver, isDrawnAnew } from '../../src/features/studio/data/drawn-anew.ts';
import { reviewMessage, runReviewCommand } from '../../src/features/studio/data/review-commands.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { noop } from '../../src/shared/utils/noop.ts';
import { fakeSupabase } from './fixtures/fake-supabase.mjs';

const BEGUN = '2026-12-24T01:02:03.000004+00:00';
const RIDE = 'ride-1';
const LINE = { type: 'LineString', coordinates: [[121, 14]] };

const rowOf = (over) => ({
  ...{ id: 'd', is_new: true, base_revision: null, revision: 3, status: 'draft', note: null },
  ...{ editor_id: 'me', created_at: BEGUN, updated_at: BEGUN, submitted_at: null },
  ...over,
});
const ROUTE = {
  signboard: 'Tala',
  via: null,
  head_stop_id: 'h',
  tail_stop_id: 't',
  is_loop: false,
};
const routeDraft = ({ route = {}, backLine = LINE } = {}) =>
  rowOf({
    kind: 'route',
    subject_id: 'r',
    payload: {
      route: { ...ROUTE, ...route },
      directions: [
        { id: 'out', reversed: false, shape: LINE },
        { id: 'back', reversed: true, shape: backLine },
      ],
    },
  });
const hintuanDraft = rowOf({ kind: 'hotspot', subject_id: 'box', payload: { stop: {} } });

const used = (subject) => ({
  subject_id: subject,
  contribution_id: RIDE,
  contribution: { consent_withdrawn_at: BEGUN },
});
const PLACES = {
  stop: [{ id: 'h', name: 'Tala Terminal', informal: 'Tala' }],
  // The tail is only drafted yet.
  draft: [{ subject_id: 't', payload: { stop: { name: 'SM Fairview', informal: null } } }],
};

const signedInAs = (id) => ({
  getSession: async () => ({ data: { session: { user: { id } } }, error: null }),
});

/** Publishes `draft` where these uses are of withdrawn rides: the answer, what was told, the calls. */
async function publish(draft, uses, editor = 'me') {
  const { client, log } = fakeSupabase((q) => {
    if (q.table === 'rpc') return { data: { code: 'approved' } };
    return q.table === 'contribution_use' ? { data: uses } : { data: PLACES[q.table] ?? [] };
  });
  setSupabase(Object.assign(client, { auth: signedInAs(editor) }));
  const told = [];
  const result = await runReviewCommand({ action: 'publish', draft }, (news) => told.push(news));
  return { result, told, log, isAsked: log.some((q) => q.op === 'publish_draft') };
}

test('a draft is published once its uses since it was begun are read, and none is of a withdrawn ride', async () => {
  const { result, told, log } = await publish(routeDraft({ backLine: null }), []);
  assert.equal(result.code, 'approved');
  assert.deepEqual(told, []);
  assert.deepEqual(
    log.map((q) => q.table === 'rpc' || q.table),
    ['contribution_use', true],
    'one read, then the publish',
  );
  assert.deepEqual(log[0].filters, [
    // The direction without a line came from nowhere.
    ['in', 'subject_id', ['out']],
    // An older use is of a line already on the map, or of a draft discarded before this one.
    ['gte', 'created_at', BEGUN],
    ['not', 'contribution.consent_withdrawn_at', 'is', null],
  ]);
});

test('a direction drawn from a withdrawn ride holds its route back, named as its card has it', async () => {
  const withdrew = 'was drawn from a recording whose contributor withdrew their consent, so this';
  const { result, told, isAsked } = await publish(routeDraft(), [used('back')]);
  assert.deepEqual([result.code, isAsked], ['refused', false]);
  assert.equal(
    reviewMessage(result),
    `SM Fairview → Tala ${withdrew} route can’t be published. Draw all of that direction again before saving, keeping none of its points, or discard the draft.`,
  );
  assert.deepEqual(told, [{ refused: [RIDE] }]);

  const both = await publish(routeDraft(), [used('back'), used('out')]);
  assert.match(
    reviewMessage(both.result),
    /^Tala → SM Fairview and SM Fairview → Tala were drawn from recordings whose contributors/,
  );
  const loop = { is_loop: true, head_stop_id: null, tail_stop_id: null, via: 'Quirino' };
  const ikot = await publish(routeDraft({ route: loop, backLine: null }), [used('out')]);
  assert.match(reviewMessage(ikot.result), /^Tala via Quirino was drawn/);
  const unknown = await publish(routeDraft({ route: { tail_stop_id: 'gone' } }), [used('out')]);
  assert.match(reviewMessage(unknown.result), /^One of its directions was drawn/);
});

test('a hintuan drawn from a withdrawn ride is held back, and only to be discarded', async () => {
  const { result, isAsked } = await publish(hintuanDraft, [used('box')]);
  assert.deepEqual([result.code, isAsked], ['refused', false]);
  assert.match(reviewMessage(result), /^This hintuan was drawn .* Discard the draft, then draw it/);
});

test('another editor is not told to draw or discard a draft that is not theirs to change', async () => {
  const route = await publish(routeDraft({ backLine: null }), [used('out')], 'you');
  assert.match(
    reviewMessage(route.result),
    /published\. Its editor can draw all of that direction again before saving, keeping none of its points, or discard the draft\.$/,
  );
  const box = await publish(hintuanDraft, [used('box')], 'you');
  assert.match(reviewMessage(box.result), /Its editor can discard the draft, then draw it/);
  const nobodys = await publish({ ...hintuanDraft, editor_id: null }, [used('box')], 'you');
  assert.match(reviewMessage(nobodys.result), /published\. Discard the draft, then draw it/);
});

test('uses that cannot be read hold the draft back, and say to try again', async () => {
  for (const answer of [{ error: { message: 'no signal' } }, { data: [{ odd: true }] }]) {
    const { client, log } = fakeSupabase((q) =>
      q.table === 'contribution_use' ? answer : { data: { code: 'approved' } },
    );
    setSupabase(client);
    for (const draft of [routeDraft(), hintuanDraft])
      await assert.rejects(runReviewCommand({ action: 'publish', draft }, noop), (err) => {
        assert.ok(err instanceof RecordingsUnreadError);
        assert.match(err.message, /could not check the recordings.*not published. Try again\.$/);
        return true;
      });
    assert.ok(!log.some((q) => q.table === 'rpc'));
  }
});

/** Discards `draft`, the database answering `code`, and `useError` when the uses are taken back. */
async function discard(draft, code, useError = null) {
  const { client, log } = fakeSupabase((q) =>
    q.table === 'rpc' ? { data: { code } } : { error: useError },
  );
  setSupabase(client);
  const result = await runReviewCommand({ action: 'discard', draft }, noop);
  return { said: reviewMessage(result), code: result.code, log };
}

test('a draft discarded takes back what was recorded since it was begun, of every direction it had', async () => {
  // A direction emptied in the draft too: the line it had there may have come from a ride.
  for (const [draft, ids] of [
    [routeDraft({ backLine: null }), ['out', 'back']],
    [hintuanDraft, ['box']],
  ]) {
    const { log, said } = await discard(draft, 'discarded');
    assert.deepEqual(
      log.map((q) => [q.op, q.filters]),
      [
        ['discard_draft', []],
        [
          'delete',
          [
            ['in', 'subject_id', ids],
            ['gte', 'created_at', BEGUN],
          ],
        ],
      ],
    );
    assert.equal(said, 'Draft discarded. What is published is unchanged.');
  }
});

test('a draft that was not discarded keeps the recordings it came from', async () => {
  for (const code of ['revision_mismatch', 'draft_too_recent', 'no_draft']) {
    const { log } = await discard(routeDraft(), code);
    assert.deepEqual(
      log.map((q) => q.op),
      ['discard_draft'],
      code,
    );
  }
});

test('a draft discarded, its uses not taken back, is said to be gone, and what may be left', async () => {
  const { code, said } = await discard(hintuanDraft, 'discarded', { message: 'no signal' });
  assert.equal(code, 'discarded');
  assert.equal(
    said,
    'Draft discarded. What is published is unchanged. A recording it was drawn from may still be listed as used (no signal).',
  );
});

test('forgetting a direction’s uses leaves those from before the draft, of its line on the map', async () => {
  const { client, log } = fakeSupabase(() => ({}));
  setSupabase(client);
  await forgetDraftUses(routeDraft(), ['out'], [RIDE]);
  assert.deepEqual(
    [log[0].table, log[0].op, log[0].filters],
    [
      'contribution_use',
      'delete',
      [
        ['in', 'subject_id', ['out']],
        ['gte', 'created_at', BEGUN],
        ['in', 'contribution_id', [RIDE]],
      ],
    ],
  );
});

test('a line is drawn another way once it keeps none of the points of the one before', () => {
  const before = [
    [121, 14],
    [121, 15],
  ];
  const cases = [
    [[[121.5, 14.5]], true, 'other points'],
    [[[121, 14.1], ...before.slice(1)], false, 'one point moved'],
    [[...before, [121, 16]], false, 'one added'],
    [[...before].reverse(), false, 'turned round'],
  ];
  for (const [now, expected, why] of cases) assert.equal(isDrawnAnew(before, now), expected, why);
  assert.equal(isDrawnAnew([], [[121, 14]]), false, 'no line before');
});

test('what a save draws over is the stored draft’s line, or what the form’s saves left there', () => {
  const points = [[121, 14]];
  const directions = [{ id: 'out', shape: LINE, control_points: points }];
  const draft = routeDraft();
  const last = (drawn) => ({ routeId: 'r', directionId: 'out', drawnOver: drawn });
  assert.deepEqual(drawnOver({ draft, directions }, 'out'), points);
  assert.deepEqual(drawnOver({ draft: null, directions }, 'out'), [], 'a line on the map');
  assert.deepEqual(drawnOver({ draft: null, directions: [] }, 'out', last([[1, 2]])), [[1, 2]]);
  assert.deepEqual(drawnOver({ draft, directions }, 'back'), [], 'another one');
});

test('a save takes back only a use its own draft is stored without, and sends the rest again', async () => {
  const drafts = [];
  const { client, log } = fakeSupabase((q) => (q.table === 'draft' ? { data: drafts } : {}));
  setSupabase(client);
  const use = (subjectId, draftOf = 'r') => ({
    ...{ contributionId: RIDE, kind: 'direction', subjectId, draftOf },
  });
  const remembered = { current: [] };
  const record = async (subjectId, draft) => {
    log.length = 0;
    await recordUses([use(subjectId, draft.subject_id)], { subjectId, draft, remembered });
    const asked = (op) => log.filter((q) => q.op === op && q.table === 'contribution_use');
    return {
      sent: asked('upsert').flatMap((q) => q.payload.map((u) => u.subject_id)),
      taken: asked('delete').flatMap((q) => q.filters[0][2]),
    };
  };
  const directions = [{ id: 'first', shape: LINE }];
  const first = { ...routeDraft(), subject_id: 'other', payload: { directions } };
  assert.deepEqual(await record('first', first), { sent: ['first'], taken: [] });
  // The ends changed onto another route: the draft before still has the ride's line.
  drafts.push(first);
  const withoutBack = routeDraft({ backLine: null });
  assert.deepEqual(await record('out', withoutBack), { sent: ['out', 'first'], taken: [] });
  assert.deepEqual(log[0].filters, [
    ['eq', 'kind', 'route'],
    ['in', 'subject_id', ['other']],
  ]);
  // Another way of it saved, and the way out still has its line: still the ride's.
  assert.deepEqual(await record('back', routeDraft()), {
    sent: ['back', 'first', 'out'],
    taken: [],
  });
  // Discarded since, the first is not sent again; the way back is stored with no line.
  drafts.length = 0;
  assert.deepEqual(await record('out', withoutBack), { sent: ['out'], taken: ['back'] });
  assert.deepEqual(remembered.current, [use('first', 'other'), use('out')]);
});
