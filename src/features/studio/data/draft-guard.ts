import { isAnothersDraft, editorNameOf, lockRefusal, OTHER_EDITOR } from './draft-lock';
import { fetchEditorNames } from './editor-names';
import { EditorRefusal } from './editor-refusal';
import type { DraftRow } from './review-schema';
import { requireSupabase } from './supabase';

/** Whether `draft` is an editor's other than the one signed in. One whose maker is gone belongs to nobody. */
export async function isHeldByAnother(draft: DraftRow): Promise<boolean> {
  if (draft.editor_id === null) return false;
  const { data, error } = await requireSupabase().auth.getSession();
  if (error) throw new Error(error.message);
  const userId = data.session?.user.id;
  return !!userId && isAnothersDraft(draft, userId);
}

/**
 * The name of the editor whose draft this is, when it is another's: null when it is one's own or
 * nobody's. An editor with no name on file is "another editor".
 */
export async function otherEditorHolding(draft: DraftRow | null): Promise<string | null> {
  if (!draft || !(await isHeldByAnother(draft))) return null;
  // A name that cannot be read must not turn the refusal into a second error.
  const names = await fetchEditorNames().catch(() => new Map<string, string>());
  return editorNameOf(names, draft.editor_id) ?? OTHER_EDITOR;
}

/**
 * Throws when `draft` is another editor's: a save built on it would replace their work. The cards
 * already keep Edit away from it; this is for a card opened before the other editor started.
 */
export async function assertNotAnothersDraft(draft: DraftRow | null): Promise<void> {
  const holder = await otherEditorHolding(draft);
  if (holder !== null) throw new EditorRefusal(lockRefusal(holder));
}
