import type { DirectionRow } from '@/features/routes/model/routes';

import { draftRefusal, signboardsDraft } from './draft-save';
import { EditorRefusal } from './editor-refusal';
import { withSignboardChange, type SignboardListChange } from './signboard-list-change';

/**
 * One change to a direction's boards, made to the list its route's draft holds as it is saved, or
 * the approved one with no draft: never to a list the page read before.
 */
export async function changeSignboards(
  direction: Pick<DirectionRow, 'id' | 'routeId'>,
  change: SignboardListChange,
): Promise<void> {
  const result = await signboardsDraft(direction, (listed) =>
    withSignboardChange(listed, change),
  ).catch((error: unknown) => {
    if (error instanceof EditorRefusal) throw error;
    // Raw words from the network or the database: for the console, not the editor.
    console.warn('A signboard change was not saved:', error);
    throw new Error('Check your connection and try again.');
  });
  const refusal = draftRefusal(result);
  if (refusal) throw new Error(refusal);
}
