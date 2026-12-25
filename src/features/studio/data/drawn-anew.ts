import { forgetDraftUses } from './draft-recordings';
import type { ReviewResult } from './review-schema';
import type { RouteDraftState } from './route-draft-state';
import type { LastRouteSave, RouteSaveIds } from './route-save-again';

type Directions = Pick<RouteDraftState, 'directions'>;

const pointsOf = ({ directions }: Directions, directionId: string): readonly unknown[] => {
  const points = directions.find((d) => d.id === directionId && d.shape !== null)?.control_points;
  return Array.isArray(points) ? points : [];
};

/**
 * The points of the line a save draws over: the stored draft's there, empty where it has none, or
 * what this form's saves have left (forgetLineBefore).
 */
export const drawnOver = (
  state: Directions & Pick<RouteDraftState, 'draft'>,
  directionId: string,
  last: LastRouteSave | undefined,
): readonly unknown[] =>
  last?.drawnOver ?? (state.draft === null ? [] : pointsOf(state, directionId));

/**
 * Keeps what a save is to write, with the form's others, before it is sent: its answer may be lost.
 * With no draft of the route now, one the form stored was published or discarded, and what it wrote
 * there is no longer the form's to empty (savedAgain).
 */
export function rememberSave(
  saved: { current: readonly LastRouteSave[] },
  state: Directions & Pick<RouteDraftState, 'draft'>,
  ids: RouteSaveIds,
): LastRouteSave {
  const last = saved.current.find((save) => save.directionId === ids.directionId);
  const saving = { ...ids, drawnOver: drawnOver(state, ids.directionId, last) };
  const isOver = (save: LastRouteSave) =>
    save === last || (state.draft === null && save.routeId === ids.routeId);
  saved.current = [...saved.current.filter((save) => !isOver(save)), saving];
  return saving;
}

/**
 * Whether a line is drawn another way: none of the points the one before it was drawn through is
 * kept. Points moved, added or taken out leave it the same line, from wherever that came.
 */
export function isDrawnAnew(before: readonly unknown[], now: readonly unknown[]): boolean {
  const kept = new Set(before.map((point) => JSON.stringify(point)));
  return before.length > 0 && !now.some((point) => kept.has(JSON.stringify(point)));
}

/**
 * Once a direction drawn another way is stored, the recordings its line before came from are no
 * longer its own: left recorded, a withdrawal of theirs would hold back a line drawn without them.
 * The next save then draws over this one alone; until then it draws over them all, as a point of
 * the first can come back in the third (Undo). One that was not stored, or could not do this,
 * leaves the same to be drawn over.
 */
export async function forgetLineBefore(
  { code, draft }: ReviewResult,
  { directions }: Directions,
  last: LastRouteSave,
): Promise<void> {
  const { directionId, drawnOver: before } = last;
  if (code !== 'ok' || !draft) return;
  const now = pointsOf({ directions }, directionId);
  const isAnew = isDrawnAnew(before, now);
  if (isAnew) {
    try {
      await forgetDraftUses(draft, [directionId]);
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Saved as a draft. Para could not record that its line was drawn another way (${why}). Save it again.`,
        { cause: err },
      );
    }
  }
  last.drawnOver = isAnew ? now : [...before, ...now];
}
