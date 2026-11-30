// A trip's stops as they first render (src/features/routes/cards/timeline-route-detail.tsx), Figma's
// RouteHintuans (4796:29755): every stop drawn and in a keyboard's reach, nothing folded. Rendered
// to HTML by React's own server renderer, the component read through Vite (it is TSX, which Node
// cannot strip).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/timeline-route-detail-test.mjs
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('../..', import.meta.url)),
  // configFile: false leaves vite.config.ts unread, so the `@/` alias is given here.
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
  logLevel: 'silent',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
after(() => vite.close());
const { TimelineRouteDetail } = await vite.ssrLoadModule(
  '/src/features/routes/cards/timeline-route-detail.tsx',
);

/** The timeline of a trip with `n` hintuans, h0 … h(n-1), as it first renders. */
const render = (n, props = {}) =>
  renderToStaticMarkup(
    createElement(TimelineRouteDetail, {
      livery: 'bus',
      routeOrigin: 'Tala',
      hintuans: Array.from({ length: n }, (_, i) => ({ id: `h${i}`, label: `Hintuan ${i}` })),
      picked: null,
      onPick() {},
      onEnd() {},
      endPicked: null,
      routeDirection: 'Novaliches',
      ...props,
    }),
  );

/** Every row, origin first: its test id, whether it is inert, its rail, and its S or E. */
const rows = (html) =>
  [
    ...html.matchAll(
      /<li data-testid="(trip-origin|trip-hintuan|trip-destination)"([^>]*)>(.*?)<\/li>/g,
    ),
  ].map(([, kind, attrs, inside]) => ({
    kind,
    id: /data-hintuan="([^"]*)"/.exec(attrs)?.[1],
    isInert: /\binert=""/.test(attrs),
    rail: /data-rail="([^"]*)"/.exec(inside)?.[1],
    sign: /data-part="(start|end)"/.exec(inside)?.[1] ?? null,
    inside,
  }));
const rails = (html) => rows(html).map((r) => r.rail);
const signs = (html) => rows(html).map((r) => r.sign);

test('every stop drawn and in reach, nothing folded, no View more', () => {
  for (const n of [0, 4]) {
    const html = render(n);
    assert.equal(rows(html).length, n + 2);
    assert.ok(rows(html).every((r) => !r.isInert));
    assert.doesNotMatch(html, /View more|View less|max-h-30/);
  }
});

test('nothing picked: every stop on the rail, S on the origin, E on the destination', () => {
  const html = render(3);
  assert.deepEqual(rails(html), ['below', 'through', 'through', 'through', 'above']);
  assert.deepEqual(signs(html), ['start', null, null, null, 'end']);
});

test('a picked end: the ride from the origin to it, the rest standing alone', () => {
  const html = render(4, { picked: 'h1', pickedPesos: '₱13', onSetStart() {} });
  assert.deepEqual(rails(html), [
    'below',
    'through',
    'above',
    'disconnected',
    'disconnected',
    'disconnected',
  ]);
  assert.deepEqual(signs(html), ['start', null, 'end', null, null, null]);
  assert.match(rows(html)[2].inside, /Set as start/);
});

test('a start and an end: S and E on their rows, the ride between on the rail', () => {
  const html = render(4, { start: 'h0', picked: 'h2', pickedPesos: '₱13', onRemoveStart() {} });
  assert.deepEqual(rails(html), [
    'disconnected',
    'below',
    'through',
    'above',
    'disconnected',
    'disconnected',
  ]);
  assert.deepEqual(signs(html), [null, 'start', null, 'end', null, null]);
  assert.match(rows(html)[1].inside, /Remove as start/);
});

test('a start alone is no ride yet: every stop alone, its S, no E', () => {
  const html = render(4, { start: 'h2', onRemoveStart() {} });
  assert.ok(rails(html).every((r) => r === 'disconnected'));
  assert.deepEqual(signs(html), [null, null, null, 'start', null, null]);
});

test('the destination picked with the start kept: its E, the ride from the S down to it', () => {
  const html = render(3, { start: 'h1', endPicked: 'to', pickedPesos: '₱20' });
  assert.deepEqual(rails(html), ['disconnected', 'disconnected', 'below', 'through', 'above']);
  assert.deepEqual(signs(html), [null, null, 'start', null, 'end']);
});

test('a train: its ends carry their station codes; a picked station its code and pesos', () => {
  const html = render(3, {
    livery: 'metro-rail-way-three',
    originCode: 'YL01',
    destinationCode: 'YL13',
  });
  assert.match(rows(html)[0].inside, />YL01</);
  assert.match(rows(html).at(-1).inside, />YL13</);
  const picked = render(3, {
    livery: 'metro-rail-way-three',
    picked: 'h1',
    pickedCode: 'YL06',
    pickedPesos: '₱20',
  });
  assert.match(rows(picked)[2].inside, /YL06/);
  assert.match(rows(picked)[2].inside, /₱20/);
});

test('a sign says its word: Start or End under the name, real text, its icon for the eye', () => {
  const html = render(2);
  assert.match(rows(html)[0].inside, /Tala<\/span>.*data-part="start".*<\/span>Start<\/span>/);
  assert.match(
    rows(html).at(-1).inside,
    /Novaliches<\/span>.*data-part="end".*<\/span>End<\/span>/,
  );
  assert.doesNotMatch(html, /sr-only/);
});

test('the stops past its ends: the same rows on the rail, a divider by each end, the words a screen reader hears', () => {
  const html = render(2, {
    before: [{ id: 'b0', label: 'Jordan Plains' }],
    after: [{ id: 'a0', label: 'Quezon City Hall' }],
  });
  assert.deepEqual(
    rows(html).map((r) => r.id ?? r.kind),
    ['b0', 'trip-origin', 'h0', 'h1', 'trip-destination', 'a0'],
  );
  assert.deepEqual(rails(html), ['below', 'through', 'through', 'through', 'through', 'above']);
  assert.deepEqual(signs(html), [null, 'start', null, null, 'end', null]);
  assert.equal([...html.matchAll(/<hr /g)].length, 2);
  // The words are inside the first row past each end, never list items of their own.
  assert.doesNotMatch(html, /<li[^>]*sr-only/);
  assert.ok(html.includes('<span class="sr-only">Past the End, </span>'));
  const order = ['Before the Start', 'Jordan Plains', 'Tala', 'Novaliches', 'Past the End'];
  const at = order.map((words) => html.indexOf(words));
  assert.ok(
    at.every((i, k) => i >= 0 && (k === 0 || i > at[k - 1])),
    `${at}`,
  );
});
