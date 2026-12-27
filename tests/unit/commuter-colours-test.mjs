// The commuter redesign's colours: those it shares with the studio (para-colours.css) and its own
// (commuter-colours.css). Each one has a light and a dark value that resolves, a utility of its
// own, and words that can be read on what they stand on, in both.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const FILES = [
  ['para', read('../../src/design-system/foundation/para-colours.css')],
  ['commuter', read('../../src/design-system/foundation/commuter-colours.css')],
];
const tokens = read('../../src/design-system/foundation/tokens.css');

/** The custom properties a file's block sets, by name without the file's prefix. */
function declaredIn([prefix, css], selector) {
  const start = css.indexOf(selector + ' {');
  assert.ok(start >= 0, `no ${selector} block in ${prefix}-colours.css`);
  const body = css.slice(start, css.indexOf('\n}', start));
  const declarations = new RegExp(`^\\s*--${prefix}-([a-z0-9-]+):\\s*([^;]+);`, 'gm');
  return [...body.matchAll(declarations)].map((m) => [m[1], m[2]]);
}

/** Both files' colours, which share no name. */
function declared(selector) {
  const all = FILES.flatMap((file) => declaredIn(file, selector));
  const byName = new Map(all);
  assert.equal(byName.size, all.length, 'a colour is in both files');
  return byName;
}

const LIGHT = declared("[data-appearance='light']");
const DARK = declared("[data-appearance='dark']");

function hexOf(value) {
  if (value.startsWith('#')) return value;
  const name = value.match(/^var\(--color-([a-z0-9-]+)\)$/)?.[1];
  assert.ok(name, `${value} is neither a hex nor one primitive`);
  if (name === 'white') return '#ffffff';
  if (name === 'black') return '#000000';
  const hex = tokens.match(new RegExp(`^\\s*--color-${name}:\\s*(#[0-9a-f]{6});`, 'm'))?.[1];
  assert.ok(hex, `no --color-${name} in tokens.css`);
  return hex;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const x = parseInt(hex.slice(i, i + 2), 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

test('every colour has a light and a dark value, in one order, and each resolves', () => {
  assert.ok(LIGHT.size > 0);
  assert.deepEqual([...DARK.keys()], [...LIGHT.keys()]);
  for (const value of [...LIGHT.values(), ...DARK.values()]) hexOf(value);
});

test('every colour is a utility', () => {
  const utilities = FILES.flatMap(([prefix, css]) => {
    const line = `^\\s*--color-${prefix}-([a-z0-9-]+): var\\(--${prefix}-([a-z0-9-]+)\\);`;
    return [...css.matchAll(new RegExp(line, 'gm'))];
  });
  assert.ok(utilities.every((m) => m[1] === m[2]));
  assert.deepEqual(
    utilities.map((m) => m[1]),
    [...LIGHT.keys()],
  );
});

const GROUNDS = ['surface-default', 'surface-raised', 'surface-sunken', 'surface-page'];
const WORDS_ON = [
  ...['text-primary', 'text-secondary', 'text-action', 'text-danger'].flatMap((words) =>
    GROUNDS.map((ground) => [words, ground]),
  ),
  ['text-tertiary', 'surface-default'],
  ['text-primary', 'surface-selected'],
  ['text-secondary', 'surface-selected'],
  ['text-action', 'surface-selected'],
  ['text-primary', 'action-secondary'],
  ['text-inverse', 'surface-inverse'],
  ['text-on-action', 'action-primary'],
  ['text-on-action', 'action-primary-hover'],
  ['text-on-action', 'action-primary-pressed'],
  ...['success', 'warning', 'danger', 'info'].map((s) => ['text-' + s, 'status-' + s]),
  ['text-primary', 'status-danger'],
  ['end-on', 'end-start'],
  ['end-on', 'end-end'],
  ['point-on-disc', 'point-disc'],
  ...['jeep', 'bus', 'uv', 'ejeep', 'carousel', 'lrt-1', 'lrt-2', 'mrt-3', 'ferry'].map((mode) => [
    'mode-on-' + mode,
    'mode-' + mode,
  ]),
  ['brand-google-text', 'brand-google-surface'],
];

for (const [appearance, colours] of [
  ['light', LIGHT],
  ['dark', DARK],
]) {
  test(`words are at least 4.5 to 1 on their ground, in ${appearance}`, () => {
    const faint = WORDS_ON.map(([words, ground]) => {
      const pair = [words, ground].map((name) => {
        assert.ok(colours.has(name), `no colour named ${name}`);
        return hexOf(colours.get(name));
      });
      return [`${words} on ${ground}`, contrast(...pair)];
    }).filter(([, ratio]) => ratio < 4.5);
    assert.deepEqual(faint, []);
  });
}

test("the studio's own colours resolve, and its red buttons' words can be read", () => {
  const css = read('../../src/design-system/foundation/studio-colours.css');
  const own = new Map(declaredIn(['studio', css], ':root'));
  assert.ok(own.size > 0);
  for (const value of own.values()) hexOf(value);
  const words = hexOf(LIGHT.get('text-on-action'));
  const fills = [...own].filter(([name]) => name.startsWith('action-'));
  assert.ok(fills.length > 0);
  assert.deepEqual(
    fills.filter(([, value]) => contrast(words, hexOf(value)) < 4.5),
    [],
  );
});
