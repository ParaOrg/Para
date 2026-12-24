import type { RouteDraftState } from './route-draft-state';
import type { SaveInput } from './route-save-input';

/** The route and the direction a form's last save was to write. */
export interface RouteSaveIds {
  routeId: string;
  directionId: string;
}

/**
 * The same form's save pressed again, after one that stored its draft and stopped, or whose answer
 * was lost: it writes the direction that save did. On a route that exists, the direction is in the
 * editor's own draft by then, so it is edited: taken for a new line it would be refused as drawn
 * already. A new route's draft is built anew, with that direction's id.
 */
export function savedAgain(
  state: Pick<RouteDraftState, 'subjectId' | 'isNew' | 'draft' | 'directions'>,
  input: SaveInput,
  last: RouteSaveIds | null,
): { input: SaveInput; makeId: () => string } {
  const again = last?.routeId === state.subjectId ? last.directionId : null;
  // Only in a draft, which is the editor's own (routeDraftState): never over what another published.
  const isDrafted = state.draft !== null && state.directions.some((d) => d.id === again);
  let drawnId = state.isNew ? again : null;
  return {
    input: isDrafted && !input.directionId ? { ...input, directionId: again } : input,
    // The drawn direction's id is asked for first, its other way's after.
    makeId: () => {
      const id = drawnId ?? crypto.randomUUID();
      drawnId = null;
      return id;
    },
  };
}
