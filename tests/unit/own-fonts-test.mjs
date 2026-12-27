// Para's own map fonts (scripts/tiles/fonts/) and the own tiles server's stand-in for them: the
// folders hold what their README says, and the stand-in reads a font stack as the Worker does.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/own-fonts-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assetKeys } from '../../workers/tiles/src/assets.ts';
import { glyphAnswer, MAX_FONTSTACK, stackFonts } from '../e2e/lib/font-stack.mjs';

const OWN_FONTS = fileURLToPath(new URL('../../scripts/tiles/fonts/', import.meta.url));
const NOTO = fileURLToPath(new URL('../e2e/fixtures/basemap/fonts/', import.meta.url));
const FOLDERS = ['Livvic Medium', 'Livvic Medium Italic', 'Livvic SemiBold'];
const FILES = ['0-255.pbf', '256-511.pbf', '8192-8447.pbf', 'OFL.txt'];

/** The first length-delimited field numbered `field` in a protobuf message. */
function lengthDelimited(bytes, field) {
  let at = 0;
  const varint = () => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++];
      value += (byte & 0x7f) * 2 ** shift;
      if (byte < 0x80) return value;
    }
  };
  while (at < bytes.length) {
    const key = varint();
    if ((key & 7) === 0) {
      varint();
      continue;
    }
    const length = varint();
    if (key >> 3 === field) return bytes.subarray(at, at + length);
    at += length;
  }
  throw new Error(`no field ${field}`);
}

/** A glyph file's font stack name (glyphs.stacks[0].name). */
const stackName = (bytes) => String(lengthDelimited(lengthDelimited(bytes, 1), 1));

test('the stand-in reads a stack as far, and in the order, the Worker does', () => {
  const stack = 'A, B,C ,D,E';
  const worker = assetKeys(`/assets/fonts/${encodeURIComponent(stack)}/0-255.pbf`) ?? [];
  assert.equal(worker.length, MAX_FONTSTACK);
  assert.deepEqual(
    worker.map((key) => key.split('/')[2]),
    stackFonts(stack),
  );
});

test('each own font holds exactly the README ranges and its licence', () => {
  const folders = readdirSync(OWN_FONTS, { withFileTypes: true }).filter((e) => e.isDirectory());
  assert.deepEqual(folders.map((e) => e.name).sort(), FOLDERS);
  for (const folder of FOLDERS) {
    assert.deepEqual(readdirSync(join(OWN_FONTS, folder)).sort(), FILES, folder);
  }
});

test("each glyph file's stack is its folder's font first, then its Noto Sans", () => {
  for (const folder of FOLDERS) {
    for (const file of FILES.filter((name) => name.endsWith('.pbf'))) {
      const name = stackName(readFileSync(join(OWN_FONTS, folder, file)));
      assert.ok(name.startsWith(`${folder},Noto Sans `), `${folder}/${file} is "${name}"`);
    }
  }
});

test('a pair answers with the first font held: Livvic, then Noto Sans past its ranges', () => {
  const livvic = glyphAnswer('/assets/fonts/Livvic SemiBold,Noto Sans Bold/0-255.pbf');
  assert.deepEqual(livvic?.body, readFileSync(join(OWN_FONTS, 'Livvic SemiBold', '0-255.pbf')));
  const noto = glyphAnswer('/assets/fonts/Livvic SemiBold,Noto Sans Bold/8704-8959.pbf');
  assert.deepEqual(noto?.body, readFileSync(join(NOTO, 'Noto Sans Bold', '8704-8959.pbf')));
});

test('no answer for a range no font holds, a font past the stack, or another path', () => {
  assert.equal(glyphAnswer('/assets/fonts/Livvic Medium,Nowhere/9984-10239.pbf'), null);
  assert.equal(glyphAnswer('/assets/fonts/A,B,C,Noto Sans Bold/0-255.pbf'), null);
  assert.equal(glyphAnswer('/assets/sprites/ofm.json'), null);
});
