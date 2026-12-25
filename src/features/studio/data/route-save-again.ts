import { withDirectionEmptied } from './route-draft-edits';
import type { RouteDraftState } from './route-draft-state';
import type { SaveInput } from './route-save-input';

/** The route and the direction a form's last save was to write. */
export interface RouteSaveIds {
  routeId: string;
  directionId: string;
}

/** What a form's last save on a route was to write, and the points the next one draws over (drawn-anew.ts). */
export interface LastRouteSave extends RouteSaveIds {
  drawnOver: readonly unknown[];
}

/**
 * The same form's save pressed again, after one that stored its draft and stopped, or whose answer
 * was lost: it writes the direction that save did. On a route that exists, the direction is in the
 * editor's own draft by then, so it is edited: taken for a new line it would be refused as drawn
 * already. Turned round since, it is the other way's line: that way is filled if it is empty and
 * the direction left empty as it was, else the save is refused and the draft kept. A new route's
 * draft is built anew, with that direction's id. `last` is the form's last save on this route: its
 * ends may have been changed onto another between the two, and back.
 */
export function savedAgain(
  state: RouteDraftState,
  input: SaveInput,
  last: RouteSaveIds | null,
): { state: RouteDraftState; input: SaveInput; makeId: () => string } {
  const again = last?.directionId ?? null;
  let drawnId = state.isNew ? again : null;
  // The drawn direction's id is asked for first, its other way's after.
  const makeId = () => {
    const id = drawnId ?? crypto.randomUUID();
    drawnId = null;
    return id;
  };
  // Only in a draft, which is the editor's own (routeDraftState): never over what another published.
  const drafted = state.draft === null ? undefined : state.directions.find((d) => d.id === again);
  if (!drafted || input.directionId) return { state, input, makeId };
  const isReversed = !state.route.is_loop && input.reversed;
  if (drafted.reversed === isReversed)
    return { state, input: { ...input, directionId: drafted.id }, makeId };
  const isOtherEmpty = state.directions.some((d) => d.reversed === isReversed && d.shape === null);
  return { state: isOtherEmpty ? withDirectionEmptied(state, drafted.id) : state, input, makeId };
}
