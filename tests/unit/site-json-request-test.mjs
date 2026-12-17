// How the site Worker reads a JSON body: bytes counted as they arrive, and a body past its bound
// stopped there, whatever its Content-Length says.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/site-json-request-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReadableStream } from 'node:stream/web';

import { limiterVerdict, readJsonBody } from '../../workers/site/src/json-request.ts';

/** A body sent in 100-byte pieces with no Content-Length, recording how far it was read. */
function streamed(pieces) {
  const seen = { pulled: 0, cancelled: false };
  const stream = new ReadableStream({
    pull(controller) {
      if (seen.pulled === pieces) return controller.close();
      seen.pulled++;
      controller.enqueue(new TextEncoder().encode(seen.pulled === 1 ? '"' : 'x'.repeat(100)));
    },
    cancel() {
      seen.cancelled = true;
    },
  });
  const request = new Request('https://para.example/api/vote', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: stream,
    duplex: 'half',
  });
  return { request, seen };
}

test('a body that says it is too large is refused unread', async () => {
  const request = new Request('https://para.example/api/vote', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': '5000' },
    body: '{}',
  });
  assert.deepEqual(await readJsonBody(request, 1024), { refused: 'too_large' });
});

test('a body with no length that runs past the bound is cancelled there, not read to its end', async () => {
  const { request, seen } = streamed(1000);
  assert.deepEqual(await readJsonBody(request, 1024), { refused: 'too_large' });
  assert.ok(seen.cancelled);
  assert.ok(seen.pulled < 20, `read ${seen.pulled} pieces`);
});

test('a body within the bound is parsed, and one that is not JSON said so', async () => {
  const good = new Request('https://para.example/api/vote', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ answer: 'oo' }),
  });
  assert.deepEqual(await readJsonBody(good, 1024), { body: { answer: 'oo' } });
  const { request } = streamed(3);
  assert.deepEqual(await readJsonBody(request, 1024), { refused: 'not_json' });
});

test('a limiter that throws gives no verdict, for the caller to answer 503', async (t) => {
  t.mock.method(console, 'error', () => {});
  assert.equal(await limiterVerdict(async () => true), true);
  assert.equal(await limiterVerdict(async () => false), false);
  assert.equal(await limiterVerdict(async () => Promise.reject(new Error('down'))), null);
});
