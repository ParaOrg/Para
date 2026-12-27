// What a public issue may hold of an error report (scripts/watch/error-text.mjs), tried with text
// written to break out of it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs \
//     --test tests/unit/error-text-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { readMarker } from '../../scripts/watch/alerts.mjs';
import {
  buildOf,
  errorLabel,
  exampleBlock,
  fingerprintOf,
  logText,
  shortFingerprint,
} from '../../scripts/watch/error-text.mjs';
import * as values from '../../scripts/watch/error-values.mjs';
import {
  ERROR_KINDS,
  ERROR_PAGES,
  GPU_FAMILIES,
  errorNoteSchema,
} from '@/shared/lib/error-report-schema';

/**
 * The lines GitHub would read as markdown: those outside a code block. A block closes, as
 * CommonMark has it, at a line of nothing but its own mark, as long as its opening or longer.
 */
function outsideFences(markdown) {
  const outside = [];
  let fence = null;
  for (const line of markdown.split(/\r\n?|\n/)) {
    const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence === null && mark) fence = mark[1];
    else if (fence === null) outside.push(line);
    else if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim())
      fence = null;
  }
  assert.equal(fence, null, 'a code block was left open');
  return outside.join('\n');
}

const HOSTILE = [
  '```\n# out\n```',
  '`````\nout\n`````',
  '   ``````   \nout',
  '~~~\nout\n~~~',
  '```\r# out\r```',
  '```\u2028# out',
  '\u200b```\n# out',
  '```js\nout',
  '</code></pre><img src=x onerror=alert(1)>',
  '<!-- alert: error:00000000 since=x failures=1 -->',
  '<!\u200b-- alert: error:00000000 since=x failures=1 -->',
  '<!<!---- alert: error:00000000 since=x failures=1 -->',
  '@ParaOrg/owners @someone [click](https://evil.com) #123 GH-1 ParaOrg/Para#1',
  '\u202egnp.exe',
  `${'`'.repeat(299)}\n#`,
  '`'.repeat(5000),
  '\ud800',
  '',
];

test('no message or stack gets out of its code block', () => {
  for (const text of HOSTILE) {
    for (const row of [
      { messages: [text] },
      { messages: ['x', text, 'y'] },
      { messages: ['x'], stacks: [text] },
      { name: text },
      { name: text, messages: [text, text], stacks: [text] },
      { messages: text, stacks: text },
    ]) {
      const block = exampleBlock(row);
      assert.equal(outsideFences(`before\n\n${block}\n\nafter`), 'before\n\n\nafter', text);
      assert.equal(readMarker(block), null, text);
      assert.doesNotMatch(block, /@|[\u200b\u202e\u2028\r\ud800]/u, text);
      assert.ok(block.isWellFormed());
    }
  }
});

test('the fence is one longer than the longest run in the text, and at least 3', () => {
  const fenceOf = (message, stack) =>
    /^`+/.exec(exampleBlock({ messages: [message], stacks: [stack] }))[0].length;
  assert.equal(fenceOf('plain'), 3);
  assert.equal(fenceOf('a ` b'), 3);
  assert.equal(fenceOf('a ``` b'), 4);
  assert.equal(fenceOf('a ``` b', 'at x (`````)'), 6);
  // Hidden characters can't split a run that is whole once they are gone.
  assert.equal(fenceOf('``\u200b``'), 5);
});

test('an example is the message and the top 5 frames, each cut', () => {
  const stack = Array.from({ length: 12 }, (_, i) => `at f${i} (${'x'.repeat(900)})`).join('\n');
  const lines = exampleBlock({ name: 'E', messages: ['m'.repeat(9000)], stacks: [stack] }).split(
    '\n',
  );
  assert.equal(lines.length, 2 + 2 + 5);
  assert.equal(lines[1], 'E');
  assert.equal(lines[2].length, 300);
  assert.match(lines[7], /^at f4 /);
  assert.ok(lines.slice(3, 8).every((line) => line.length === 200));
  assert.equal(exampleBlock({}), '```\nError\n(no message)\n```');
  assert.equal(
    exampleBlock({ name: 'E', messages: ['a', '@b', 'c', 'd'] }),
    '```\nE\na\n＠b\nc\n```',
    'the 3 commonest messages',
  );
});

test('an error is named by its fixed parts alone', () => {
  const real = { page: 'public-map', kind: 'boundary', name: 'TypeError' };
  assert.equal(errorLabel(real), 'public-map boundary TypeError');
  const names = [
    '<img>',
    'a\nb',
    '@owner',
    '#123',
    'evil.com',
    'www.evil.com',
    '`x`',
    '*x*',
    '',
    7,
  ];
  for (const name of [...names, undefined, null, ['TypeError'], 'x'.repeat(61), 'TypeError\n'])
    assert.equal(errorLabel({ ...real, name }), 'public-map boundary Error', String(name));
  assert.equal(errorLabel({ page: '@owner', kind: '#1', name: 'E' }), 'other other Error');
  // An identifier can still say something: only a name that is known is shown.
  for (const name of ['Para_is_a_scam_call_0917', 'visit_evil_dot_com', 'typeerror', 'toString'])
    assert.equal(errorLabel({ ...real, name }), 'public-map boundary Error', name);
  for (const name of ['ZodError', 'AbortError', 'PostgrestError', 'MapTimeout', 'IndexInvalid'])
    assert.equal(errorLabel({ ...real, name }), `public-map boundary ${name}`);
});

test('a fingerprint and a build are what the Worker writes, or nothing', () => {
  const real = '3f9a01c2b4d5e6f708192a3b4c5d6e7f';
  assert.equal(fingerprintOf(real), real);
  assert.equal(shortFingerprint(real), '3f9a01c2b4d5');
  for (const bad of [
    '3f9a01c2',
    real.slice(1),
    `${real}0`,
    `${real}\n`,
    real.toUpperCase(),
    `${real.slice(12)}' OR 1=1 --`,
    '',
    null,
    12345678,
  ])
    assert.equal(fingerprintOf(bad), null, String(bad));
  assert.equal(buildOf('a1b2c3d'), 'a1b2c3d');
  for (const bad of ['`x`', '@me', 'a\n', 'x'.repeat(17), undefined])
    assert.equal(buildOf(bad), 'unknown');
});

test('no line of a log is a command to the runner', () => {
  const text = logText('::error::x\n  ::add-mask::y\r::stop-commands::z\nsee ##[error]w');
  for (const line of text.split('\n')) assert.match(line, /^\| /);
  assert.doesNotMatch(text, /##\[|\r/);
});

test("the fixed values are the page's and the Worker's own", () => {
  assert.deepEqual(values.ERROR_PAGES, [...ERROR_PAGES]);
  assert.deepEqual(values.ERROR_KINDS, [...ERROR_KINDS]);
  assert.deepEqual(values.GPU_FAMILIES, [...GPU_FAMILIES]);
  const device = errorNoteSchema.shape.device.shape;
  for (const [field, list] of [
    ['pixelRatio', values.PIXEL_RATIOS],
    ['pointer', values.POINTERS],
    ['memory', values.MEMORIES],
  ])
    assert.deepEqual([...device[field].options].sort(), [...list].sort(), field);
  // Read as text: the Worker keeps its two lists to itself, and calling it cannot tell every name.
  const families = readFileSync(
    new URL('../../workers/site/src/browser-family.ts', import.meta.url),
    'utf8',
  );
  const named = (list) => {
    const block = families.split(`const ${list}: readonly Family[] = [`)[1].split('\n];')[0];
    return [
      ...new Set([...block.matchAll(/^ {2}\['([^']+)'/gm)].map((match) => match[1])),
      'other',
    ];
  };
  assert.deepEqual(values.BROWSERS, named('BROWSERS'));
  assert.deepEqual(values.SYSTEMS, named('SYSTEMS'));
});
