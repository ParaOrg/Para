import assert from 'node:assert/strict';
import { test } from 'node:test';

import { refreshDraftBase } from '../../src/features/studio/data/draft-base.ts';
import { assertNotAnothersDraft } from '../../src/features/studio/data/draft-guard.ts';
import {
  OTHER_EDITOR,
  editorNameOf,
  isAnothersDraft,
  lockMessage,
  lockRefusal,
} from '../../src/features/studio/data/draft-lock.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';

const draft = (editor_id) => ({ editor_id });

/** A client that is signed in as `userId` and whose editor_name table answers `rows` (or fails). */
const clientAs = (userId, rows) => {
  const answer = rows
    ? { data: rows, count: rows.length, error: null }
    : { data: null, count: null, error: { message: 'no access' } };
  const query = { select: () => query, order: () => query, range: () => Promise.resolve(answer) };
  setSupabase({
    auth: {
      getSession: async () => ({ data: { session: { user: { id: userId } } }, error: null }),
    },
    from: () => query,
  });
};

test("a draft is another editor's only when it has a maker who is not the signed-in editor", () => {
  assert.equal(isAnothersDraft(draft('a'), 'b'), true);
  assert.equal(isAnothersDraft(draft('a'), 'a'), false);
  assert.equal(isAnothersDraft(draft(null), 'a'), false);
  assert.equal(isAnothersDraft(null, 'a'), false);
});

test('the maker is called by the name on file, or by plain words', () => {
  const names = new Map([
    ['a', 'Marisol'],
    ['blank', ''],
  ]);
  assert.equal(editorNameOf(names, 'a'), 'Marisol');
  assert.equal(editorNameOf(names, 'blank'), null);
  assert.equal(editorNameOf(names, 'missing'), null);
  assert.equal(editorNameOf(names, null), null);
});

test('the notice names the editor, and never shows an id when there is no name', () => {
  assert.match(lockMessage({ state: 'other', name: 'Marisol' }), /^Being changed by Marisol\./);
  const plain = lockMessage({ state: 'other', name: null });
  assert.ok(plain.includes(OTHER_EDITOR));
  assert.ok(!/[0-9a-f]{8}-/.test(plain));
  assert.match(lockRefusal('Marisol'), /being changed by Marisol/);
  assert.match(lockRefusal(null), /another editor/);
  assert.match(lockMessage({ state: 'checking' }), /Checking/);
  assert.match(lockMessage({ state: 'unknown' }), /Could not check/);
});

test('a save on no draft, or on your own, goes ahead', async () => {
  clientAs('a', []);
  await assertNotAnothersDraft(null);
  await assertNotAnothersDraft(draft('a'));
  await assertNotAnothersDraft(draft(null));
});

test("a save on another editor's draft is refused, naming them", async () => {
  clientAs('b', [{ user_id: 'a', name: 'Marisol' }]);
  await assert.rejects(assertNotAnothersDraft(draft('a')), /being changed by Marisol/);
});

test('with no name on file, or the names unreadable, the refusal says another editor and no id', async () => {
  for (const rows of [[], null]) {
    clientAs('b', rows);
    await assert.rejects(assertNotAnothersDraft(draft('a-1234-id')), (error) => {
      assert.match(error.message, /another editor/);
      assert.ok(!error.message.includes('a-1234-id'));
      return true;
    });
  }
});

test("Keep my draft (refresh_draft_base) is refused on another editor's draft", async () => {
  clientAs('b', [{ user_id: 'a', name: 'Marisol' }]);
  const other = {
    id: 'd',
    kind: 'route',
    revision: 1,
    status: 'draft',
    editor_id: 'a',
    payload: {},
  };
  await assert.rejects(refreshDraftBase(other, 4), /being changed by Marisol/);
});
