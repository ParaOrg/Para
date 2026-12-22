// The scrub an error report's text goes through, on the page and again in the Worker
// (src/shared/utils/error-scrub.ts): what it takes out, what it keeps, and that a second pass
// changes nothing.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/error-scrub-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MESSAGE_MAX, scrubMessage } from '../../src/shared/utils/error-scrub.ts';

const ORIGIN = 'https://para.ph';
const UUID = '7e7e7e90-0000-4000-8000-0000000000b1';
// Made up, and joined here so that no secret scanner takes it for a real one.
const WEB_TOKEN = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxIn0', 'abc-DEF_123'].join('.');
const message = (text) => scrubMessage(text, ORIGIN);

/** Each message, and what is left of it. */
const MESSAGES = [
  // Numbers: a coordinate's decimals, long runs. Short ones stay.
  ['No route at 14.59951, -120.98422', 'No route at <n>, <n>'],
  ['at 14,59951', 'at <n>'],
  ['id 123456 of 1234', 'id <n> of 1234'],
  // A pair that could be a latitude and a longitude goes at two decimals, a lone number at three.
  ['No route at 14.599, 120.984', 'No route at <n>'],
  ['near 14.59,120.98', 'near <n>'],
  ['box 14.59,120.98,14.6,121.0 is empty', 'box <n> is empty'],
  ['{lat: 14.6, lng: 120.98}', '{lat: <n>}'],
  ['off by 14.599 m', 'off by <n> m'],
  ['zoom 15.25 of 2.5 to 3.5', 'zoom <n>'],
  ['took 15.25 s, ratio 1.5', 'took <n>'],
  ['took 15.25 s', 'took 15.25 s'],
  // Phone numbers, however they are spaced.
  ['Call 0917 123 4567 now', 'Call <n> now'],
  ['Call +63 917-123-4567.', 'Call <n>.'],
  ['Call (02) 8123-4567', 'Call <n>'],
  ['Call 0917.123.4567', 'Call <n>'],
  // Tokens.
  [`Bad ${WEB_TOKEN} sent`, 'Bad <id> sent'],
  ['Bad key sb_publishable_a1B2c3D4e5F6', 'Bad key <id>'],
  ['x.getBoundingClientRect is not a function', 'x.getBoundingClientRect is not a function'],
  // Ids and emails.
  [`No line ${UUID} here`, 'No line <id> here'],
  [`No line ${UUID.toUpperCase()}`, 'No line <id>'],
  ['Sent to juan.delacruz+para@example.com.ph now', 'Sent to <email> now'],
  ['Sent to хуан@почта.рф now', 'Sent to <email> now'],
  ['Sent to 用户@例子.公司', 'Sent to <email>'],
  ['Sent to juan@localhost, twice', 'Sent to <email>, twice'],
  // Quotes of each kind, short and long.
  ['No place "SM"', 'No place "…"'],
  ["reading 'x' of `Quiapo Church, Manila`", 'reading "…" of "…"'],
  ["No place 'St. Mary's Academy' found", 'No place "…" found'],
  ["Can't read 'Cubao', it isn't there", 'Can\'t read "…", it isn\'t there'],
  ["Unknown route'Quiapo'", 'Unknown route"…"'],
  ['No place "Blumentritt sta', 'No place "…"'],
  ['Unexpected token \'x\', "{"q":"Sta. Cruz","r":[1]}" is not valid JSON', 'Unexpected token "…"'],
  [
    'Unexpected end, ..."ce":"Quiapo"... is not valid JSON',
    'Unexpected end, ..."…":"…"... is not valid JSON',
  ],
  // An apostrophe inside a quoted string: where it could end there, everything after goes.
  ["No place 'Teachers' Village East' found", 'No place "…"'],
  ["No place 'Teachers' Village Ea", 'No place "…"'],
  ["No place 'Rosario' Ave' in 'Pasig'", 'No place "…"'],
  ["No 'Sta. Ana', 'Quiapo' or 'Cubao'", 'No "…", "…" or "…"'],
  // Quotes of other kinds.
  ['No place “Sta. Cruz” or ‘St. Mary’s’', 'No place "…" or "…"'],
  ['No place «Quiapo», „Cubao“ or ‹Pasig›', 'No place "…", "…" or "…"'],
  ['No place 「北駅」 or 『南駅』', 'No place "…" or "…"'],
  ['No place ‘Teachers’ Village East’', 'No place "…"'],
  // Paths: whole for this site's own scripts alone, else the first segment.
  ['/data/search/streets/qu.json: HTTP 404', '/data: HTTP 404'],
  ['GET (/data/lines/a.json) failed', 'GET (/data) failed'],
  ['no data/search/streets/qu.json', 'no data'],
  ['at C:\\Users\\juan\\a.js', 'at C:'],
  ['Expected text/html and/or 3/4', 'Expected text/html and/or 3/4'],
  ['Failed /assets/card-Ab123456.js:1:123456', 'Failed /assets/card-Ab123456.js:1:123456'],
  // Addresses.
  [
    'Failed to fetch https://para.ph/?from=14.5,121.0&to=Quiapo#top now',
    'Failed to fetch https://para.ph now',
  ],
  ['Bad link /studio/?route=quiapo-cubao', 'Bad link /studio'],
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
    'text/html; 5.25 s',
    'Style is not done loading',
    'timeout after 9000 ms (3 of 4)',
    '',
  ]) {
    assert.equal(message(text), text);
  }
});

test("React's own error number is a public code, and stays", () => {
  assert.equal(
    message(
      'Minified React error #418; visit https://react.dev/errors/418?args[]=Quiapo for the full message.',
    ),
    'Minified React error #418; visit https://react.dev for the full message.',
  );
});

test('a message cut in the middle of a quoted string is not cut again by the Worker', () => {
  const once = message(`${'w'.repeat(12)} "a" ${'word '.repeat(56)}"Quiapo Church" end`);
  assert.ok(once.length <= MESSAGE_MAX);
  assert.equal(message(once), once);
});

test('no text at the size limit is slow to scrub', () => {
  const units = [
    'a',
    '"',
    "'",
    'a@',
    '1',
    '1.1 ',
    '1 ',
    '(',
    ')x',
    '?',
    '/',
    '/a',
    '-',
    'eyJ',
    'a.',
    ':/',
    "s' a",
  ];
  for (const unit of units) {
    const from = performance.now();
    message(unit.repeat(2000));
    assert.ok(performance.now() - from < 100, unit);
  }
});

test('a message is cut to its limit, and a long one never ends in half an id or coordinate', () => {
  assert.equal(message('word '.repeat(200)).length, MESSAGE_MAX);
  const long = `${'"x" '.repeat(490)}${'y'.repeat(35)} 14.59951`;
  assert.ok(!message(long).includes('14.5'));
});
