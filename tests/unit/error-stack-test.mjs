// An error report's stack, on the page and again in the Worker (src/shared/utils/error-stack.ts):
// which lines are frames, what is kept of one, and which errors aren't Para's to hear about.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/error-stack-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isForeignError, scrubStack, STACK_MAX } from '../../src/shared/utils/error-stack.ts';

const ORIGIN = 'https://para.ph';
const stack = (...lines) => scrubStack(lines.join('\n'), ORIGIN);

test("a stack keeps this site's files and their lines, and no other path", () => {
  assert.equal(
    stack(
      'TypeError: No place Quiapo',
      '    at openCard (https://para.ph/assets/index-Ab12.js:1:123456)',
      '    at async https://para.ph/assets/index-Ab12.js:2:10',
      '    at Array.map (<anonymous>)',
      '    at load (https://cdn.example/lib/Quiapo.js:3:4)',
      '    at Object.run (https://para.ph/?q=Quiapo:5:6)',
      '    at run (eval at go (https://x.example/a.js:1:2), <anonymous>:1:1)',
    ),
    [
      'at openCard (/assets/index-Ab12.js:1:123456)',
      'at /assets/index-Ab12.js:2:10',
      'at Array.map (<other>)',
      'at load (<other>)',
      'at Object.run (<other>)',
      'at run (<other>)',
    ].join('\n'),
  );
});

test("Safari's and Firefox's frames read the same way", () => {
  assert.equal(
    stack(
      'openCard@https://para.ph/assets/index-Ab12.js:1:20',
      '@https://para.ph/assets/index-Ab12.js:2:1',
      'map@[native code]',
      'write to juan@example.com',
    ),
    [
      'at openCard (/assets/index-Ab12.js:1:20)',
      'at /assets/index-Ab12.js:2:1',
      'at map (<other>)',
    ].join('\n'),
  );
});

test('a stack scrubbed twice is the same, and stays inside its limits', () => {
  const frames = Array.from(
    { length: 40 },
    (_, line) =>
      `    at ${'f'.repeat(90)} (https://para.ph/assets/${'a'.repeat(200)}.js:${line}:1)`,
  );
  const once = stack('Error: x', ...frames);
  assert.ok(once.length <= STACK_MAX);
  assert.ok(once.split('\n').length <= 12);
  assert.equal(scrubStack(once, ORIGIN), once);
  assert.equal(stack('Error: x', ...frames.map(() => '    at f (native)')).split('\n').length, 12);
});

test("an extension's error, a hidden script's and the ResizeObserver one are not Para's", () => {
  for (const scheme of ['chrome-extension', 'moz-extension', 'safari-web-extension']) {
    assert.ok(isForeignError('x is null', `Error: x\n    at f (${scheme}://abc/content.js:1:2)`));
    assert.ok(isForeignError('x is null', `f@${scheme}://abc/content.js:1:2`));
  }
  assert.ok(isForeignError('Script error.'));
  assert.ok(isForeignError('ResizeObserver loop completed with undelivered notifications.'));
  assert.ok(!isForeignError('Script error.', 'f@https://para.ph/assets/a.js:1:2'));
  assert.ok(!isForeignError('x is null', '    at f (https://para.ph/assets/a.js:1:2)'));
  assert.ok(!isForeignError('x is null'));
});

test('a line of the message is never read as a frame, however it ends', () => {
  const lines = [
    'Error: mail to juan.delacruz@example.com:25',
    'juan.delacruz@example.com:25',
    'Quiapo Church@12:34',
    '    at Quiapo Church (14.599:12)',
    'Sta. Cruz',
  ];
  assert.equal(stack(...lines, '    at f (/assets/a-Ab12.js:1:2)'), 'at f (/assets/a-Ab12.js:1:2)');
});

test("a frame keeps a function's name alone, never words where a name would be", () => {
  assert.equal(
    stack(
      '    at new Foo (https://para.ph/assets/a.js:1:2)',
      '    at Object.run [as go] (https://para.ph/assets/a.js:1:2)',
      '    at Sta. Cruz to Quiapo (https://para.ph/assets/a.js:1:2)',
      'global code@https://para.ph/assets/a.js:3:4',
      'mail to juan@https://para.ph/assets/a.js:3:4',
    ),
    [
      'at new Foo (/assets/a.js:1:2)',
      'at Object.run [as go] (/assets/a.js:1:2)',
      'at /assets/a.js:1:2',
      'at global code (/assets/a.js:3:4)',
      'at /assets/a.js:3:4',
    ].join('\n'),
  );
});
