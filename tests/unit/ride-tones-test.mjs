// The colour a route's ride wears in the studio's lists (ride-tones.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rideTone } from '../../src/features/studio/common/ride-tones.ts';

test('a train wears its own line, and an LRT whose line is not said none', () => {
  assert.equal(rideTone({ mode: 'lrt', routeCode: 'LRT-1' }), 'lrt-1');
  assert.equal(rideTone({ mode: 'lrt', routeCode: 'LRT-2' }), 'lrt-2');
  assert.equal(rideTone({ mode: 'lrt', routeCode: null }), 'none');
});

test('a P2P wears the bus, and a tricycle and a ride not set wear no colour', () => {
  assert.equal(rideTone({ mode: 'p2p' }), 'bus');
  assert.equal(rideTone({ mode: 'tricycle' }), 'none');
  assert.equal(rideTone(null), 'none');
});
