import { withDirectionEmptied } from './route-draft-edits';
import type { RouteDraftState } from './route-draft-state';
import type { SaveInput } from './route-save-input';

/** The route and the direction a form's last save was to write. */
export interface RouteSaveIds {
  routeId: string;
  directionId: string;
}

/** What a form's last save of a direction was to write, and the points the next one draws over (drawn-anew.ts). */
export interface LastRouteSave extends RouteSaveIds {
  drawnOver: readonly unknown[];
}

/**
 * The same form's save pressed again. `saves` is every direction its saves were to write, each kept
 * from before it was sent: a save that was refused or whose answer was lost may have been stored or
 * not, so what the draft holds now is read from the draft, never from which save was the last. The
 * form has one line, so its draft has it one way: the direction that runs this way is written
 * again (taken for a new line it would be refused as drawn already), or an empty one is filled,
 * and any other the form may have written is emptied. Where the way it now runs is drawn and is not the
 * form's, the save is refused (withDirectionSaved) and the draft kept. A new route's draft is
 * built anew, with the id its direction had.
 */
export function savedAgain(
  state: RouteDraftState,
  input: SaveInput,
  saves: readonly RouteSaveIds[],
): { state: RouteDraftState; input: SaveInput; makeId: () => string } {
  const written = saves.filter((s) => s.routeId === state.subjectId).map((s) => s.directionId);
  let drawnId = state.isNew ? written[0] : undefined;
  // The drawn direction's id is asked for first, its other way's after.
  const makeId = () => {
    const id = drawnId ?? crypto.randomUUID();
    drawnId = undefined;
    return id;
  };
  // Only in a draft, which is the editor's own (routeDraftState): never over what another published.
  if (state.draft === null || input.directionId) return { state, input, makeId };
  const isReversed = !state.route.is_loop && input.reversed;
  const own = state.directions.filter((d) => written.includes(d.id));
  const again = own.find((d) => d.reversed === isReversed);
  return {
    state: own.filter((d) => d !== again).reduce((s, d) => withDirectionEmptied(s, d.id), state),
    input: { ...input, directionId: again?.id ?? null },
    makeId,
  };
}
