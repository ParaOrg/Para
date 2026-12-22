// The scrub an error report's text goes through, on the page and again in the Worker
// (src/shared/utils/error-scrub.ts): what it takes out, what it keeps, and that a second pass
// changes nothing.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/error-scrub-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  isForeignError,
  MESSAGE_MAX,
  scrubMessage,
  scrubStack,
  STACK_MAX,
} from '../../src/shared/utils/error-scrub.ts';

const ORIGIN = 'https://para.ph';
const UUID = '7e7e7e90-0000-4000-8000-0000000000b1';
const message = (text) => scrubMessage(text, ORIGIN);
const stack = (...lines) => scrubStack(lines.join('\n'), ORIGIN);

/** Each message, and what is left of it. */
const MESSAGES = [
  // Numbers: a coordinate's decimals, long runs. Short ones stay.
  ['No route at 14.59951, -120.98422', 'No route at <n>, <n>'],
  ['at 14,59951', 'at <n>'],
  ['id 123456 of 1234', 'id <n> of 1234'],
  // Ids and emails.
  [`No line ${UUID} here`, 'No line <id> here'],
  [`No line ${UUID.toUpperCase()}`, 'No line <id>'],
  ['Sent to juan.delacruz+para@example.com.ph now', 'Sent to <email> now'],
  // Quotes of each kind, short and long.
  ['No place "SM"', 'No place "…"'],
  ["reading 'x' of `Quiapo Church, Manila`", 'reading "…" of "…"'],
  ["No place 'St. Mary's Academy' found", 'No place "…" found'],
  ["Can't read 'Cubao', it isn't there", 'Can\'t read "…", it isn\'t there'],
  ["Unknown route'Quiapo'", 'Unknown route"…"'],
  ['No place "Blumentritt sta', 'No place "…"'],
  [
    'Unexpected token \'x\', "{"q":"Sta. Cruz","r":[1]}" is not valid JSON',
    'Unexpected token "…", "…" is not valid JSON',
  ],
  [
    'Unexpected end, ..."ce":"Quiapo"... is not valid JSON',
    'Unexpected end, ..."…"... is not valid JSON',
  ],
  // Addresses.
  [
    'Failed to fetch https://para.ph/?from=14.5,121.0&to=Quiapo#top now',
    'Failed to fetch https://para.ph now',
  ],
  ['Bad link /studio/?route=quiapo-cubao', 'Bad link /studio/'],
  ['See (https://react.dev/errors/418?args[]=HTML).', 'See (https://react.dev).'],
  ['GET https://juan:secret@example.com/a', 'GET https://example.com'],
  ['blob:https://para.ph/' + UUID, 'blob:https://para.ph'],
  ['Refused data:text/plain,Quiapo', 'Refused data:'],
  [
    'Failed to fetch dynamically imported module: https://para.ph/assets/card-Ab123456.js',
    'Failed to fetch dynamically imported module: /assets/card-Ab123456.js',
  ],
  ['Failed: https://evil.example/assets/card.js', 'Failed: https://evil.example'],
];

test('a message loses what could say where, who or what was typed', () => {
  for (const [text, left] of MESSAGES) assert.equal(message(text), left);
});

test('a second scrub, the Worker’s, changes nothing', () => {
  for (const [text] of MESSAGES) assert.equal(message(message(text)), message(text), text);
});

test('a clean message comes back unchanged', () => {
  for (const text of [
    'Cannot read properties of undefined',
    "Can't find variable: foo",
    'Minified React error #418; see the docs',
    'Style is not done loading',
    'timeout after 9000 ms (3 of 4)',
    '',
  ]) {
    assert.equal(message(text), text);
  }
});

test('a message is cut to its limit, and a long one never ends in half an id or coordinate', () => {
  assert.equal(message('word '.repeat(200)).length, MESSAGE_MAX);
  const long = `${'"x" '.repeat(490)}${'y'.repeat(35)} 14.59951`;
  assert.ok(!message(long).includes('14.5'));
});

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
