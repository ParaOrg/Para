// Which channel an error report is kept under, by its host (src/shared/config/report-channel.ts): the
// page and the Worker both ask it, and a host with no channel sends and keeps nothing.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/report-channel-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { reportChannelOf } from '../../src/shared/config/report-channel.ts';

const CHANNELS = {
  'staging-para.para-ph-info.workers.dev': 'staging',
  'Staging-Para.para-ph-info.workers.dev.': 'staging',
  'claude-error-reports-02-worker-para.para-ph-info.workers.dev': 'preview',
  'd5971c15-para.para-ph-info.workers.dev': 'preview',
};

const NONE = [
  'www.para.ph',
  'www.para-commute.org',
  'para-commute.org',
  'localhost',
  '127.0.0.1',
  '',
  'para.ph.example.com',
  'notpara.ph',
  'staging-para.evil.workers.dev',
  'staging-para.para-ph-info.workers.dev.example.com',
  'para-tiles.para-ph-info.workers.dev',
];

test("each of Para's hosts has its channel, in any case and with a trailing dot", () => {
  for (const [host, channel] of Object.entries(CHANNELS)) {
    assert.equal(reportChannelOf(host), channel, host);
  }
});

test('the old address, a local server and a look-alike have none', () => {
  for (const host of NONE) assert.equal(reportChannelOf(host), null, host);
});

// Off until the privacy policy names error reports (ADR 0020), and never taken for a preview.
test('production has none while its reports are off', () => {
  for (const host of ['para.ph', 'PARA.PH', 'para.ph.', 'para.para-ph-info.workers.dev'])
    assert.equal(reportChannelOf(host), null, host);
});
