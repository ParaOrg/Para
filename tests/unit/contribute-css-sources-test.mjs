// The contributor page builds its own Tailwind (src/app/contribute/contribute.css: `source(none)`
// and a list of @source paths). A file the page draws but the list leaves out gets none of its
// classes from it: the toast came out unstyled. On the web build the public map's own Tailwind
// (global.css, scanning all of src/) can hide that, through the CSS of a chunk both pages load;
// the Android app's build (vite.apk.config.ts) has no public map, so there it shows: the Map Data
// Source sheet's rows lost their spacing. So every file the page reaches, statically or lazily,
// that writes class names must be in the list, and both builds start from the same page.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/contribute-css-sources-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = join(root, 'src');
const cssFile = join(src, 'app', 'contribute', 'contribute.css');
const entry = join(src, 'app', 'contribute', 'main.tsx');
const page = join(root, 'contribute', 'index.html');
const apkConfig = join(root, 'vite.apk.config.ts');

/** A file's path from the repository root, written with `/` on every system. */
const fromRoot = (file) => relative(root, file).split(sep).join('/');

const SPECIFIERS = [
  /\bimport\s+(?:type\s+)?[^'"]*?from\s+['"]([^'"]+)['"]/g,
  /\bexport\s+[^'"]*?from\s+['"]([^'"]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\bimport\s+['"]([^'"]+)['"]/g,
];

/** The source file an import names, or null for a package or anything not code. */
function resolveImport(from, specifier) {
  let base;
  if (specifier.startsWith('@/')) base = join(src, specifier.slice(2));
  else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier);
  else return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (/\.tsx?$/.test(candidate) && existsSync(candidate)) return candidate;
  }
  return null;
}

/** Every source file the contributor page's entry reaches, type-only imports aside. */
function reachedFrom(start) {
  const seen = new Set();
  const queue = [start];
  while (queue.length > 0) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const pattern of SPECIFIERS) {
      for (const match of text.matchAll(pattern)) {
        if (/^import\s+type\b/.test(match[0])) continue;
        const next = resolveImport(file, match[1]);
        if (next) queue.push(next);
      }
    }
  }
  return seen;
}

/** The files and folders contribute.css scans, as absolute paths. */
function scanned() {
  const css = readFileSync(cssFile, 'utf8');
  return [...css.matchAll(/^@source\s+'([^']+)';/gm)].map((match) =>
    resolve(dirname(cssFile), match[1]),
  );
}

// A class list written, or cn() called; not cn's own definition (`cn(...classes`).
const writesClasses = (file) => /className=|\bcn\((?!\.\.\.)/.test(readFileSync(file, 'utf8'));

test('both builds of the contributor page start from its one entry', () => {
  assert.match(readFileSync(page, 'utf8'), /src="\/src\/app\/contribute\/main\.tsx"/);
  assert.match(readFileSync(apkConfig, 'utf8'), /contribute: 'contribute\/index\.html'/);
});

test('every file the contributor page draws is in its CSS sources', () => {
  const sources = scanned();
  const missing = [...reachedFrom(entry)]
    .filter((file) => !file.endsWith('.stories.tsx') && writesClasses(file))
    .filter(
      (file) => !sources.some((source) => file === source || file.startsWith(`${source}${sep}`)),
    )
    .map(fromRoot);
  assert.deepEqual(missing, [], `add to contribute.css: ${missing.join(', ')}`);
});

// Without the import Tailwind makes no such class and says nothing: the switch's off track vanished.
test('the sheet imports the shared colours, if a file the page draws wears one', () => {
  const wearing = [...reachedFrom(entry)]
    .filter((file) =>
      /\b(?:bg|text|border|ring|fill|stroke|outline)-para-[a-z]/.test(readFileSync(file, 'utf8')),
    )
    .map(fromRoot);
  assert.ok(wearing.includes('src/design-system/primitives/switch.tsx'), 'the switch not found');
  const css = readFileSync(cssFile, 'utf8');
  assert.match(css, /^@import '[^']*\/para-colours\.css';/m, `worn by ${wearing.join(', ')}`);
});

test('past its imports, no rule of the sheet reaches beyond the contributor page', () => {
  const css = readFileSync(cssFile, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^@(?:import|source)[^;]*;/gm, '');
  // What stands before each brace: a rule's selectors, or an @supports round some.
  const selectors = [...css.matchAll(/([^{};]+)\{/g)]
    .map((match) => match[1].trim())
    .filter((prelude) => !prelude.startsWith('@'))
    .flatMap((prelude) => prelude.split(','));
  assert.ok(selectors.length > 0, 'no rule read');
  assert.deepEqual(
    selectors.map((each) => each.trim()).filter((each) => !each.includes('.contribute-page')),
    [],
  );
});

test('the walk finds the page’s shared/ui files at all', () => {
  const reached = [...reachedFrom(entry)].map(fromRoot);
  assert.ok(reached.includes('src/shared/ui/toast-host.tsx'), 'toast-host not reached');
  assert.ok(reached.includes('src/shared/ui/turnstile.tsx'), 'turnstile not reached');
});
