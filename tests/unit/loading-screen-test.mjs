// The map's loader (Figma 5158:2708): the jeepney and "Loading the map…", drawn by the root
// index.html from its first paint, before any of the app's script, and taken over by MapView.
// The page asks for it with a placeholder that the build and the dev server fill
// (scripts/node/vite-plugins/map-loader.ts); this holds that to the page, its words to the
// design's, and its stylesheet and drawing to the tokens. The stylesheet is read as text where only
// it can say what holds. phone-test holds the loader to the page as the browser draws it, and
// MapLoader's plays (map-loader.stories.tsx) each of its states.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/loading-screen-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  MAP_LOADER_PLACEHOLDER,
  OPENING_LOADER_PLACEHOLDER,
  mapLoaderInPage,
} from '../../scripts/node/vite-plugins/map-loader.ts';
import { OPENING_LOADER_ATTR } from '../../src/features/contribute/opening-loader.ts';
import { SLOW_AFTER_MS } from '../../src/features/routes/map/map-load-state.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const page = read('../../index.html');
const studio = read('../../studio/index.html');
const contribute = read('../../contribute/index.html');
const css = read('../../src/features/routes/map/map-loader.css');
const jeepney = read('../../src/features/routes/map/jeepney.svg');
const tokens = read('../../src/design-system/foundation/tokens.css');
const tailwind = read('../../node_modules/tailwindcss/theme.css');
const fonts = read('../../src/design-system/foundation/fonts.css');

/** A custom property's value as `source` writes it, spaces folded. */
const valueIn = (source, name) => {
  const m = new RegExp(`\\s${name}:\\s*([^;]+);`).exec(source);
  assert.ok(m, `${name}`);
  return m[1].replace(/\s+/g, ' ').trim();
};
/** The declarations of the stylesheet's first rule for `selector`, in order: [property, value]. */
const rule = (selector) => {
  const at = css.indexOf(`\n${selector} {`);
  assert.ok(at >= 0, `map-loader.css has ${selector}`);
  const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
  return body
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]);
};
const values = (decls, property) => decls.filter(([p]) => p === property).map(([, v]) => v);

/** The page as the build hands it out: the plugin's markup in place, its stylesheet in <head>. */
const handler = mapLoaderInPage().transformIndexHtml.handler;
const built = handler(page);

test('the root page asks for the loader beside an empty #root, before its script', () => {
  assert.match(page, /<div id="root"><\/div>/, 'React empties #root; the loader is not in it');
  const at = page.indexOf(MAP_LOADER_PLACEHOLDER);
  assert.ok(at > page.indexOf('<div id="root"></div>'));
  assert.ok(at < page.indexOf('<script type="module" src="/src/app/public-map/main.tsx">'));
  assert.equal(handler(studio), studio, 'the studio page has none, and is left alone');
});

test('the contributor page draws the same loader, saying "Loading…", for its script to take away', () => {
  const at = contribute.indexOf(OPENING_LOADER_PLACEHOLDER);
  assert.ok(at > contribute.indexOf('<div id="root"></div>'), 'beside #root, not in it');
  assert.ok(at < contribute.indexOf('<script type="module" src="/src/app/contribute/main.tsx">'));
  const { html, tags } = handler(contribute);
  assert.match(html, new RegExp(`<div id="map-loader" ${OPENING_LOADER_ATTR}>`));
  assert.match(html, /<span class="map-loader-loading">Loading…<\/span>/);
  assert.equal(html.includes('map-loader-failure'), false, 'its page says its own failures');
  assert.deepEqual(tags, built.tags, "the public map's stylesheet, whole");
});

test('the build fills it: the jeepney, the words and the failure, with the stylesheet inline', () => {
  assert.equal(built.html.includes(MAP_LOADER_PLACEHOLDER), false);
  assert.match(built.html, /<div id="map-loader">/);
  // What Try again is described by (map-failure-actions.tsx).
  assert.match(built.html, /id="map-loader-failure"/);
  assert.match(built.html, /<svg class="map-loader-jeepney"[^>]* aria-hidden="true"/);
  assert.equal(/<!--[^>]*map-loader-cut/.test(built.html), false, "the drawing's notes left out");
  assert.deepEqual(
    built.tags.map((tag) => [tag.tag, tag.injectTo]),
    [['style', 'head']],
  );
  assert.equal(built.tags[0].children.includes('/*'), false, 'the comments left out');
  assert.match(built.tags[0].children, /#map-loader \{/);
});

// The other words, and the roles they are said in, are in MapLoader's plays.
test("offline, it says the design's words: what Para needs, and what to do", () => {
  assert.match(
    built.html,
    /<h2>You’re offline<\/h2>\s*<p>Para needs the internet the first time it opens\. Connect to mobile data or Wi‑Fi, then try again\.<\/p>/,
  );
});

// No browser suite waits out the 8 s.
test('the slow words come at 8 s by the stylesheet alone, before any script, as MapView says them', () => {
  const seconds = `${SLOW_AFTER_MS / 1000}s`;
  assert.deepEqual(values(rule('.map-loader-loading'), 'animation'), [
    `map-loader-hide 0s ${seconds} forwards`,
  ]);
  assert.deepEqual(values(rule('.map-loader-slow'), 'visibility'), ['hidden']);
  assert.deepEqual(values(rule('.map-loader-slow'), 'animation'), [
    `map-loader-show 150ms ease-out ${seconds} forwards`,
  ]);
  // MapView's slow makes the words the line's own text (page-loader.ts), and fades it in.
  assert.deepEqual(values(rule("#map-loader[data-state='slow'] .map-loader-line"), 'animation'), [
    'map-loader-in 150ms ease-out',
  ]);
});

// MapLoader's plays tap one control in a corner; a part over the middle that took taps would pass them.
test('it never takes a tap over the page: only Try again and what is with it do', () => {
  assert.deepEqual(values(rule('#map-loader'), 'pointer-events'), ['none']);
  const taking = [...css.matchAll(/([^{}]+)\{[^}]*pointer-events: auto/g)].map((m) => m[1].trim());
  assert.deepEqual(taking, [
    "#map-loader:is([data-state='failed'], [data-state='offline']) .map-loader-actions",
  ]);
});

// phone-test sees the gray, the map's own, over the whole screen; its browser has oklch(), and it
// compares the loader's face with itself.
test("a browser without oklch() gets the gray as a hex first; the words are in the page's face", () => {
  const screen = rule('#map-loader');
  assert.deepEqual(values(screen, 'background-color'), [
    '#f5f5f5',
    valueIn(tailwind, '--color-neutral-100'),
  ]);
  assert.deepEqual(values(screen, 'font-family'), [valueIn(fonts, '--font-sans')]);
});

// The stylesheet goes inline, before the tokens' own, so it holds a copy of each.
test('its words are in the tokens: text/secondary under, text/primary for the failure', () => {
  assert.equal(valueIn(tokens, '--text-secondary'), 'var(--color-neutral-10)');
  assert.equal(valueIn(tokens, '--text-primary'), 'var(--color-neutral-13)');
  const secondary = valueIn(tokens, '--color-neutral-10');
  const primary = valueIn(tokens, '--color-neutral-13');
  assert.deepEqual(values(rule('.map-loader-line'), 'color'), [secondary]);
  assert.deepEqual(values(rule('.map-loader-failure p'), 'color'), [secondary]);
  assert.deepEqual(values(rule('.map-loader-failure h2'), 'color'), [primary]);
});

test("the jeepney's every colour is a token's, its parts the ones the stylesheet moves", () => {
  const tokenHexes = new Set(
    [...tokens.matchAll(/--color-[\w-]+:\s*(#[0-9a-f]{6});/gi)].map((m) => m[1].toLowerCase()),
  );
  // White (the flag's) is Tailwind's own --color-white, which the semantic tokens build on
  // (--surface, --content-inverse): its #fff, written out.
  const white = valueIn(tailwind, '--color-white');
  assert.equal(white, '#fff');
  tokenHexes.add('#ffffff');
  const colours = [...jeepney.matchAll(/(?:fill|stroke)="(#[0-9a-f]{3,8})"/gi)].map((m) =>
    m[1].toLowerCase(),
  );
  assert.ok(colours.length > 0);
  for (const colour of new Set(colours)) assert.ok(tokenHexes.has(colour), `${colour} is a token`);
  assert.match(jeepney, /focusable="false"/);
  assert.equal(jeepney.match(/class="map-loader-cut"/g)?.length, 3, 'three cuts for the boil');
  assert.equal(jeepney.match(/class="map-loader-wheel"/g)?.length, 2, 'two wheels');
  for (const part of ['map-loader-body', 'map-loader-dashes']) {
    assert.match(jeepney, new RegExp(`class="${part}"`));
    assert.match(css, new RegExp(`\\.${part} \\{`));
  }
});

// No browser suite reads what an animation moves, or watches the loader with motion reduced.
test('only transform and opacity move (visibility swaps the words), and none with reduced motion', () => {
  for (const [, body] of css.matchAll(/@keyframes [\w-]+ \{([\s\S]*?)\n\}/g)) {
    for (const [, property] of body.matchAll(/([\w-]+):/g)) {
      // visibility flips once, discretely: nothing is laid out again.
      assert.ok(['transform', 'opacity', 'visibility'].includes(property), `${property} animates`);
    }
  }
  for (const [, transition] of css.matchAll(/transition:\s*([^;]+);/g)) {
    assert.match(transition, /^(opacity \d+ms [\w-]+|none)$/);
  }
  const still = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(still, /\.map-loader-jeepney \*,[^{]*\{\s*animation: none;/);
  assert.match(still, /#map-loader \{\s*transition: none;/);
});
