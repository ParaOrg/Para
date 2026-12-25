import { forgetDraftUses } from './draft-recordings';
import type { ReviewResult } from './review-schema';
import type { RouteDraftState } from './route-draft-state';
import type { LastRouteSave } from './route-save-again';

type Directions = Pick<RouteDraftState, 'directions'>;

const pointsOf = ({ directions }: Directions, directionId: string): readonly unknown[] => {
  const points = directions.find((d) => d.id === directionId && d.shape !== null)?.control_points;
  return Array.isArray(points) ? points : [];
};

/**
 * The points of the line a save draws over: the stored draft's there, empty where it has none, or
 * what this form's last save left (forgetLineBefore).
 */
export const drawnOver = (
  state: Directions & Pick<RouteDraftState, 'draft'>,
  directionId: string,
  last: LastRouteSave | null,
): readonly unknown[] =>
  last?.directionId === directionId
    ? last.drawnOver
    : state.draft === null
      ? []
      : pointsOf(state, directionId);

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
 * The next save then draws over this one. One that was not stored, or could not do this, leaves
 * the same line to be drawn over.
 */
export async function forgetLineBefore(
  { code, draft }: ReviewResult,
  { directions }: Directions,
  last: LastRouteSave,
): Promise<void> {
  const { directionId, drawnOver: before } = last;
  if (code !== 'ok' || !draft) return;
  const now = pointsOf({ directions }, directionId);
  if (isDrawnAnew(before, now)) {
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
  last.drawnOver = now;
}
