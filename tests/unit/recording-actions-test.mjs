// What an editor may do with a recording: the line it offers, what its phone's menu item does, and
// the hintos and flagged stops read for the map, a withdrawn recording's never.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/recording-actions-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';

import { emptyWords } from '../../src/features/studio/contributors/empty-words.ts';
import { lineOffer } from '../../src/features/studio/contributors/line-offer.ts';
import { flagPins } from '../../src/features/studio/contributors/opened-data.ts';
import { phoneItem } from '../../src/features/studio/contributors/phone-words.ts';
import { ANSWER_LIMIT_MS, NoAnswerError } from '../../src/features/studio/data/answer-limit.ts';
import {
  blockContributor,
  deleteContribution,
  hideContribution,
} from '../../src/features/studio/data/contributions-write.ts';
import {
  batchesFlagged,
  fetchListedFlags,
} from '../../src/features/studio/data/listed-flags-read.ts';
import { fetchListedHintos } from '../../src/features/studio/data/listed-hintos-read.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';

import { T0 } from './fixtures/contribution-ride.mjs';
import { fakeSupabase } from './fixtures/fake-supabase.mjs';

const MIN = 60_000;
const iso = (ms) => new Date(ms).toISOString();
const WHOLE = [
  [121, 14.6],
  [121, 14.7],
];
const RIDE = [
  [121, 14.62],
  [121, 14.68],
];
const stretch = (mode, line, ride = 0) => ({ mode, line, ride, piece: 0 });

test('a recording all riding offers its own line; one with a walk offers its ride alone', () => {
  assert.deepEqual(lineOffer({ line: WHOLE }, [stretch('ride', RIDE, 1)]).line, WHOLE);
  const walked = lineOffer({ line: WHOLE }, [stretch('walk', null), stretch('ride', RIDE, 1)]);
  assert.equal(walked.kind, 'line');
  assert.deepEqual(walked.line, RIDE);
});

test('two rides are each used on their own; one too short to use leaves the other the line', () => {
  const walk = stretch('walk', null);
  const two = [stretch('ride', RIDE, 1), walk, stretch('ride', WHOLE, 2)];
  assert.deepEqual(lineOffer({ line: WHOLE }, two), { kind: 'rides', count: 2 });
  const short = [stretch('ride', null, 1), walk, stretch('ride', RIDE, 2)];
  assert.deepEqual(lineOffer({ line: WHOLE }, short).line, RIDE);
});

test('with nothing to use, it offers nothing and says why: all walking, too short, or withdrawn', () => {
  const offers = [
    lineOffer({ line: WHOLE }, [stretch('walk', null)]),
    lineOffer({ line: WHOLE }, [stretch('walk', null), stretch('ride', null, 1)]),
    // Withdrawn: the reader gives it no line, and its trail is never read.
    lineOffer({ line: null }, []),
  ];
  assert.deepEqual(
    offers.map(({ kind }) => kind),
    ['none', 'none', 'none'],
  );
  assert.equal(new Set(offers.map(({ why }) => why)).size, 3);
});

test('an empty list offers the one change that would fill it', () => {
  const done = [];
  const filters = {
    days: 30,
    ride: 'any',
    tab: 'waiting',
    setDays: (days) => done.push(days),
    setRide: (ride) => done.push(ride),
    setTab: (tab) => done.push(tab),
  };
  emptyWords({ ...filters, ride: 'bus' }, 9, false).action.onAction();
  emptyWords(filters, 9, false).action.onAction();
  emptyWords(filters, 0, false).action.onAction();
  assert.deepEqual(done, ['any', 'all', 90]);
  assert.equal(emptyWords({ ...filters, days: 90 }, 0, false).action, undefined);
});

test('past the newest 500, an empty list speaks for those alone, never for the whole period', () => {
  const filters = { days: 30, ride: 'any', tab: 'waiting' };
  const said = (over, isCut = true) => {
    const { title, detail } = emptyWords({ ...filters, ...over }, 500, isCut);
    return `${title}. ${detail}`;
  };
  for (const over of [{}, { tab: 'used' }, { ride: 'bus' }, { ride: 'bus', tab: 'all' }]) {
    assert.match(said(over), /in the newest 500\..* newest 500 recordings of the last 30 days/);
    assert.doesNotMatch(said(over), /Every recording|No recording of/);
    assert.doesNotMatch(said(over, false), /500/);
  }
  // At the shortest period there is no shorter one to choose.
  assert.match(said({}), /Choose a shorter period/);
  assert.doesNotMatch(said({ days: 7 }), /shorter period/);
});

test('a phone unread is not blocked; one read is, and a blocked one is unblocked', () => {
  const read = { info: { uploadCount: 1, blockedAt: null, blockNote: '' } };
  const settled = { isFetching: false, hasFailed: false };
  const action = (over) => phoneItem('a697d4', { ...settled, ...over }).action;
  assert.equal(action({ info: undefined, isFetching: true }), null);
  assert.equal(action({ info: undefined, hasFailed: true }), 'retry');
  assert.equal(action(read), 'block');
  assert.equal(action({ info: { ...read.info, blockedAt: T0 } }), 'unblock');
  assert.equal(phoneItem('a697d4', { ...settled, ...read }).detail, 'It has sent 1 recording');
});

const head = (seq, minute, lng) => ({
  contribution_id: 'open',
  seq,
  first_at: iso(T0 + minute * MIN),
  first_lat: 14_600_000,
  first_lng: lng * 1e6,
});

test('a stop flagged is looked for in the batch its time falls in, and in no other', () => {
  const heads = [head(1, 10, 121.1), head(0, 0, 121), head(2, 20, 121.2)];
  const marks = [-1, 12, 45].map((minute) => ({ at: T0 + minute * MIN, note: null }));
  assert.deepEqual(
    batchesFlagged(heads, marks).map((b) => [b.head.seq, b.next?.seq, b.marks.length]),
    [
      [0, 1, 1],
      [1, 2, 1],
      [2, undefined, 1],
    ],
  );
  assert.deepEqual(
    batchesFlagged(heads, marks.slice(1, 2)).map((b) => b.head.seq),
    [1],
  );
});

/** Two recordings, one of them withdrawn: the database gives only the other as available. */
function listed() {
  const marked = [{ kind: 'mark', at: iso(T0 + 15 * MIN) }];
  const { client, log } = fakeSupabase((q) => {
    if (q.table === 'contribution') return { data: [{ id: 'open', events: marked }] };
    if (q.table === 'hinto')
      return { data: [{ contribution_id: 'open', lat: 14.6, lng: 121.05, seconds: 90 }] };
    if (!q.select.includes('dt_ms')) return { data: [head(0, 0, 121), head(1, 10, 121.1)] };
    return {
      data: [
        {
          ...head(1, 10, 121.1),
          dt_ms: [0, 600_000],
          dlat: [0, 0],
          dlng: [0, 100_000],
          accuracy_m: [5, 5],
        },
      ],
    };
  });
  setSupabase(client);
  return log;
}

test("the map's hintos are the available recordings', a withdrawn one never asked for", async () => {
  const log = listed();
  const told = [];
  assert.deepEqual(await fetchListedHintos(['open', 'gone'], (said) => told.push(said)), [
    { contributionId: 'open', at: [121.05, 14.6], seconds: 90 },
  ]);
  assert.deepEqual(told, [{ available: ['open'], refused: ['gone'] }]);
  const available = log.find((q) => q.table === 'contribution');
  assert.deepEqual(available.filters.at(-1), ['is', 'consent_withdrawn_at', null]);
  assert.deepEqual(log.find((q) => q.table === 'hinto').filters, [
    ['in', 'contribution_id', ['open']],
  ]);
});

test('and its flagged stops are placed from the one batch each fell in', async () => {
  const log = listed();
  const told = [];
  const [flags] = await fetchListedFlags(['open', 'gone'], (said) => told.push(said));
  assert.deepEqual(told, [{ available: ['open'], refused: ['gone'] }]);
  assert.equal(flags.contributionId, 'open');
  assert.equal(flags.marks.length, 1);
  assert.equal(flagPins(flags).length, 1);
  const batches = log.filter((q) => q.table === 'point_batch');
  assert.equal(batches.length, 2);
  assert.deepEqual(batches[0].filters, [['in', 'contribution_id', ['open']]]);
  assert.deepEqual(batches[1].filters, [['or', 'and(contribution_id.eq.open,seq.eq.1)']]);
});

test('the listed recordings are asked about 50 at a time, and every row past the first 1,000 is read', async () => {
  const ids = Array.from({ length: 120 }, (_, i) => `r${i}`);
  // The first fifty hold 2,000 hintos, so a third page is what says there are no more.
  const held = (asked) => (asked.includes('r0') ? 2_000 : 3);
  const { client, log } = fakeSupabase((q) => {
    const asked = q.filters.find(([op]) => op === 'in')[2];
    if (q.table === 'contribution') return { data: asked.map((id) => ({ id, events: [] })) };
    const [from, to] = q.range;
    const count = Math.max(0, Math.min(to + 1, held(asked)) - from);
    return {
      data: Array.from({ length: count }, (_, i) => ({
        contribution_id: asked[0],
        lat: 14.6,
        lng: 121,
        seconds: from + i,
      })),
    };
  });
  setSupabase(client);
  const told = [];
  const hintos = await fetchListedHintos(ids, (said) => told.push(said));
  assert.deepEqual(
    told.flatMap(({ available }) => available),
    ids,
  );
  assert.equal(hintos.length, 2_006);
  assert.equal(new Set(hintos.map((h) => h.seconds)).size, 2_000);
  const askedOf = (table) =>
    log
      .filter((q) => q.table === table)
      .map((q) => q.filters.find(([op]) => op === 'in')[2].length);
  assert.deepEqual(askedOf('contribution'), [50, 50, 20]);
  assert.ok(Math.max(...askedOf('hinto')) <= 50);
  assert.deepEqual(
    log.filter((q) => q.table === 'hinto' && q.range[0] > 0).map((q) => q.range),
    [
      [1_000, 1_999],
      [2_000, 2_999],
    ],
  );
});

test('a change never answered is given up on, saying it may still have been made', async () => {
  const { client, log } = fakeSupabase(() => new Promise(() => {}));
  setSupabase(client);
  mock.timers.enable({ apis: ['setTimeout'] });
  const changes = [
    [() => deleteContribution('a'), /may still have been deleted/],
    [() => hideContribution('a', ''), /may still have been hidden/],
    [() => blockContributor('p', ''), /may still have been blocked/],
  ];
  for (const [change, said] of changes) {
    const ended = change().catch((error) => error);
    mock.timers.tick(ANSWER_LIMIT_MS);
    const error = await ended;
    assert.ok(error instanceof NoAnswerError);
    assert.match(error.message, said);
    assert.equal(log.at(-1).signal.aborted, true, 'nor is it still on its way');
  }
  mock.timers.reset();
});
