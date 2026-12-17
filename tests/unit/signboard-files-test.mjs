// Which dropped or picked files can be signboards (src/features/studio/panels/signboard-files.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/signboard-files-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSvgFile, pickSvgs } from '../../src/features/studio/panels/signboard-files.ts';

const file = (name, type = '') => ({ name, type });

test('an SVG is known by its type or by its name, in any case', () => {
  assert.equal(isSvgFile(file('a.svg', 'image/svg+xml')), true);
  assert.equal(isSvgFile(file('a.svg')), true);
  assert.equal(isSvgFile(file('BOARD.SVG')), true);
  assert.equal(isSvgFile(file('board', 'image/svg+xml')), true);
  assert.equal(isSvgFile(file('photo.png', 'image/png')), false);
  assert.equal(isSvgFile(file('svg')), false);
});

test('all SVG: nothing to say', () => {
  const files = [file('a.svg'), file('b.svg')];
  assert.deepEqual(pickSvgs(files), { svgs: files, notice: null });
});

test('one skipped file is named', () => {
  const a = file('a.svg');
  const { svgs, notice } = pickSvgs([a, file('photo.png', 'image/png')]);
  assert.deepEqual(svgs, [a]);
  assert.equal(
    notice,
    'Only SVG files can be signboards — skipped photo.png. Export it as SVG and try again.',
  );
});

test('several skipped files: the first, and how many more', () => {
  const { svgs, notice } = pickSvgs([file('a.png'), file('b.jpg'), file('c.gif')]);
  assert.deepEqual(svgs, []);
  assert.match(notice, /skipped a\.png \+2 more\./);
});
