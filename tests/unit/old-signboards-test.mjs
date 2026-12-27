// The paste file that brings the signboards already on routes into the signboard library
// (supabase/apply/20261224110000_old_signboards_apply.sql): each picture's fingerprint is the one
// the studio works out for its files.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/old-signboards-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { cleanSignboardSvg } from '../../src/features/routes/model/signboard-svg.ts';
import { signboardFingerprint } from '../../src/features/studio/data/signboard-fingerprint.ts';

const ROOT = new URL('../../', import.meta.url);
const sqlOf = (file) =>
  readFileSync(new URL(`supabase/apply/20261224110000_old_signboards_${file}.sql`, ROOT), 'utf8');

/** Each row of old_board: ('name', 'fingerprint', array['file', …]). */
const boardsIn = (sql) =>
  [...sql.matchAll(/\('([^']+)',\s+'([0-9a-f]{64})',\s+array\[([^\]]+)\]\)/g)].map(
    ([, name, fingerprint, files]) => ({
      name,
      fingerprint,
      files: files.match(/[0-9a-f-]+\.svg/g),
    }),
  );
const boards = boardsIn(sqlOf('apply'));

test('23 pictures, 39 files, no name, picture or file twice', () => {
  const once = (values) => new Set(values).size === values.length;
  assert.equal(boards.length, 23);
  assert.equal(boards.flatMap((board) => board.files).length, 39);
  assert.ok(once(boards.map((board) => board.name)));
  assert.ok(once(boards.map((board) => board.fingerprint)));
  assert.ok(once(boards.flatMap((board) => board.files)));
});

test('each published file still here has the fingerprint its row says', async () => {
  let read = 0;
  for (const { name, fingerprint, files } of boards)
    for (const file of files) {
      const path = new URL(`public/data/signboards/${file}`, ROOT);
      // A signboard switched off everywhere leaves the published files.
      if (!existsSync(path)) continue;
      const cleaned = cleanSignboardSvg(readFileSync(path, 'utf8'));
      assert.ok('svg' in cleaned, file);
      assert.equal(await signboardFingerprint(cleaned.svg), fingerprint, `${name}: ${file}`);
      read += 1;
    }
  assert.ok(read > 0, 'no published signboard was read');
});

test('the check looks for the same signboards, and the undo takes them out', () => {
  assert.deepEqual(boardsIn(sqlOf('check')), boards);
  assert.deepEqual(boardsIn(sqlOf('revert')), boards);
});
