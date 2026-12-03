// The weight budgets weigh each chunk with the content hashes in the file names it lists replaced by
// hashes worked out from the names (scripts/checks/build-weight.mjs), so a lazy chunk's new hash
// cannot move the shared chunk's weight, while code added to a chunk still weighs what it weighs.
//
//   node --test tests/unit/stable-hashes-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';

import { withStableHashes } from '../../scripts/checks/build-weight.mjs';

const hash = () => randomBytes(6).toString('base64url');

/** A shared chunk's text that lists lazy chunks and stylesheets by their hashed names. */
function chunkText(hashes, code = '') {
  const deps = hashes.map((h, i) => `"assets/lazy-${i}-${h}.${i % 2 ? 'css' : 'js'}"`);
  return `const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=[${deps.join(',')}])))=>i.map(i=>d[i]);
import{a as e}from"./react-${hashes[0]}.js";${code}export{e as t};`;
}

const filesOf = (hashes) => [
  ...hashes.map((h, i) => `lazy-${i}-${h}.${i % 2 ? 'css' : 'js'}`),
  `react-${hashes[0]}.js`,
];

const weigh = (hashes, code) =>
  gzipSync(withStableHashes(chunkText(hashes, code), filesOf(hashes))).length;

test('a chunk weighs the same whatever the hashes of the files it lists', () => {
  const hashes = Array.from({ length: 24 }, hash);
  const sizes = new Set(Array.from({ length: 20 }, () => weigh(hashes.map(() => hash()))));
  assert.equal(sizes.size, 1);
});

test('without the stable hashes, the same change moves the weight', () => {
  const sizes = new Set(
    Array.from({ length: 20 }, () => {
      const hashes = Array.from({ length: 24 }, hash);
      return gzipSync(chunkText(hashes)).length;
    }),
  );
  assert.ok(sizes.size > 1);
});

test('code added to the chunk still adds its weight', () => {
  const hashes = Array.from({ length: 24 }, hash);
  const code = 'function addedCode(route){return route.stops.filter(s=>s.isHotspot).length*3}';
  assert.ok(weigh(hashes, code) > weigh(hashes) + 40);
});

test('a stable hash is the same length and still looks like a hash', () => {
  const text = 'import"./map-style-CCBBEU-o.js";"assets/map-style-BRUf0OOH.css"';
  const stable = withStableHashes(text, ['map-style-CCBBEU-o.js', 'map-style-BRUf0OOH.css']);
  assert.equal(stable.length, text.length);
  assert.match(stable, /^import"\.\/map-style-[\w-]{8}\.js";"assets\/map-style-[\w-]{8}\.css"$/);
  assert.notEqual(stable, text);
  // The .js and .css of one name get different hashes, as two real files would.
  const [jsHash, cssHash] = [...stable.matchAll(/map-style-([\w-]{8})\./g)].map((m) => m[1]);
  assert.notEqual(jsHash, cssHash);
});

test('names that are not files of the build, and the rest of the text, are left alone', () => {
  const text =
    'const a="not-a-fileABCDEFGH.js";import"./react-CnTnkveV.js";const b="page-toasts.js"';
  assert.equal(withStableHashes(text, ['page-toasts.js', 'zod-C1D1YqdT.js']), text);
});

test('two files of the same name keep different hashes', () => {
  const files = ['place-search-CVrBFeRK.js', 'place-search-Cj3IxPo5.js'];
  const stable = withStableHashes(`"${files[0]}","${files[1]}"`, files);
  const [first, second] = [...stable.matchAll(/place-search-([\w-]{8})\.js/g)].map((m) => m[1]);
  assert.notEqual(first, second);
});
