import type { DirectionDrawing, DirectionRow } from '@/features/routes/model/routes';

import { assertNotAnothersDraft } from './draft-guard';
import { draftOf } from './drafts';
import { drawingOf, withDrawing } from './live';
import type { DraftRow } from './review-schema';
import { routeStateFromDraft } from './route-draft-state';

/** Said when the editor's own draft has emptied the direction they asked to edit. */
export const EMPTIED_IN_DRAFT =
  'Your draft of this route deletes this direction. Open the route’s other direction to approve or discard the draft.';

/**
 * The drawing Edit route opens: the editor's own draft of the route when they
 * have one, else the approved row. Saving builds on the draft (draft-reads.ts
 * routeDraftState), so opening the approved line instead would save it over
 * the draft's redraw. Another editor's draft is refused, as a save on it is.
 * Extend and Follow read the approved row (withDrawing): a borrowed line names
 * an approved direction.
 */
export async function drawingToEdit(
  v: DirectionRow,
  /** How the route's draft is read: through the query cache, so the save form starts from it. */
  readDraft: (routeId: string) => Promise<DraftRow | null> = (routeId) => draftOf('route', routeId),
  /** How the approved drawing is read: through the query cache too, for the same form. */
  readApproved: (v: DirectionRow) => Promise<DirectionDrawing> = withDrawing,
): Promise<DirectionDrawing> {
  const kept = await readDraft(v.routeId);
  await assertNotAnothersDraft(kept);
  const drafted = kept && routeStateFromDraft(kept).directions.find((d) => d.id === v.id);
  if (!drafted) return readApproved(v);
  const drawing = drawingOf(v, drafted);
  if (drawing.controlPoints.length === 0) throw new Error(EMPTIED_IN_DRAFT);
  return drawing;
}
