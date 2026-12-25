import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { directionRows } from './direction-rows';
import { routeDraftState, stateForNewLine } from './draft-reads';
import { claimDraft, saveDraft, type DraftKind, type ReviewResult } from './drafts';
import { drawnOver, forgetLineBefore } from './drawn-anew';
import { hintuanLinksFor } from './hintuan-links';
import { hotspotDraftBase } from './hotspot-draft-base';
import { hotspotPayloadOf, isOverOthersEntryPoints, NOTHING_KEPT } from './hotspot-draft-state';
import type { SaveHotspotInput } from './hotspot-save-input';
import { withDirectionEmptied, withDirectionSaved, withSignboards } from './route-draft-edits';
import { routePayloadOf, servedRouteOf, type DraftBase } from './route-draft-state';
import { savedAgain, type LastRouteSave, type RouteSaveIds } from './route-save-again';
import type { SaveInput } from './route-save-input';
import { routeTravelEnds } from './route-travel-ends';

// The studio's saves as drafts (0022): each builds the subject's whole state (a route with every
// direction and its links, or a hotspot with its own) and stores it in `draft`. Nothing here writes
// the published rows: only publish_draft does. The state is read in draft-reads.ts and
// hotspot-draft-base.ts, and built by the pure functions in route-draft-state.ts,
// route-draft-edits.ts and hotspot-draft-state.ts.

/**
 * The draft stored: a first one claimed with its base, a kept one replaced if
 * nobody changed it since it was read. A claim that finds another editor's
 * draft made meanwhile answers `revision_mismatch`, as a changed draft does:
 * the payload was built without it and is not stored.
 */
async function storeDraft(
  kind: DraftKind,
  base: DraftBase,
  payload: Record<string, unknown>,
): Promise<ReviewResult> {
  if (base.draft) return saveDraft(base.draft.id, base.draft.revision, payload);
  const claimed = await claimDraft(kind, base.subjectId, base.isNew, base.baseRevision, payload);
  if (claimed.code === 'ok' && claimed.created === false) {
    // A new subject's id is this form's own: a draft already under it is this
    // form's earlier save whose answer was lost, so it is brought up to date.
    if (base.isNew && claimed.draft)
      return saveDraft(claimed.draft.id, claimed.draft.revision, payload);
    return { code: 'revision_mismatch', draft: claimed.draft };
  }
  return claimed;
}

/** A direction's save, as a draft of its whole route. */
export async function saveRouteDraft(
  asked: SaveInput,
  hotspots: readonly HotspotRow[],
  /** A new route's id, kept by the form across retries. */
  newRouteId: string = crypto.randomUUID(),
  /** What the form's last save on each route was to write, kept across retries too. */
  saved: { current: readonly LastRouteSave[] } = { current: [] },
): Promise<RouteSaveIds & { result: ReviewResult }> {
  const kept = asked.routeId
    ? await routeDraftState(asked.routeId)
    : await stateForNewLine(asked, newRouteId);
  const last = saved.current.find((save) => save.routeId === kept.subjectId) ?? null;
  const { state, input, makeId } = savedAgain(kept, asked, last);
  const loop = state.directions.length === 0 ? input.isLoop : state.route.is_loop;
  const { shape } = directionRows({ ...input, isLoop: loop }, state.subjectId);
  const route = servedRouteOf(state, input);
  const ends = loop ? undefined : routeTravelEnds(state, input, hotspots);
  const links = hintuanLinksFor(shape.coordinates, hotspots, route, ends);
  const next = withDirectionSaved(state, input, links, makeId);
  const ids = { routeId: state.subjectId, directionId: next.directionId };
  const saving = { ...ids, drawnOver: drawnOver(state, ids.directionId, last) };
  saved.current = [...saved.current.filter((save) => save !== last), saving]; // Its answer may be lost.
  const result = await storeDraft('route', next.state, routePayloadOf(next.state));
  await forgetLineBefore(result, next.state, saving);
  return { result, ...ids };
}

/** A direction's delete, as a draft of its route with that direction emptied. */
export async function deleteDirectionDraft(direction: DirectionRow): Promise<ReviewResult> {
  const state = withDirectionEmptied(await routeDraftState(direction.routeId), direction.id);
  return storeDraft('route', state, routePayloadOf(state));
}

/**
 * A direction's signboard list, as a draft of its route: `listOf` of the list the draft holds now, or
 * the approved one. A file only the draft lists is in the bucket but unlisted, so never published.
 */
export async function signboardsDraft(
  direction: Pick<DirectionRow, 'id' | 'routeId'>,
  listOf: (listed: readonly string[]) => readonly string[],
): Promise<ReviewResult> {
  const now = await routeDraftState(direction.routeId);
  const listed = now.directions.find((d) => d.id === direction.id)?.signboards ?? [];
  const state = withSignboards(now, direction.id, listOf(listed));
  return storeDraft('route', state, routePayloadOf(state));
}

/**
 * A hotspot's save, as a draft of the hotspot with all its links. A new
 * hotspot gets its id here; its station line, bound and entry points are the
 * input's, or, where the input has none, those it has (hotspotDraftBase).
 * Entry points that would go over others published since the form opened are
 * not stored: it answers `conflict` (isOverOthersEntryPoints).
 */
export async function saveHotspotDraft(
  input: SaveHotspotInput,
  /** A new hotspot's id, kept by the form across retries. */
  newHotspotId: string = crypto.randomUUID(),
): Promise<{ result: ReviewResult; hotspotId: string }> {
  if (!input.hotspotId) {
    const hotspotId = newHotspotId;
    const result = await storeDraft(
      'hotspot',
      { subjectId: hotspotId, isNew: true, baseRevision: null, draft: null },
      hotspotPayloadOf(input, NOTHING_KEPT),
    );
    return { result, hotspotId };
  }
  const hotspotId = input.hotspotId;
  const { base, kept } = await hotspotDraftBase(hotspotId);
  if (isOverOthersEntryPoints(input, kept)) return { result: { code: 'conflict' }, hotspotId };
  const result = await storeDraft('hotspot', base, hotspotPayloadOf(input, kept));
  return { result, hotspotId };
}

/** What a stored draft says: the map is unchanged until it is approved. */
export const DRAFTED = 'Saved as a draft. The map changes once it is approved.';

/** A draft save's or take-down's refusal in the editor's words; null when it went through. */
export function draftRefusal(r: ReviewResult): string | null {
  switch (r.code) {
    case 'ok':
    case 'taken_down':
      return null;
    case 'revision_mismatch':
      return 'Someone else changed this draft since you opened it. Close this and open it again to see their version.';
    case 'conflict':
      return 'This changed on the map since you opened it. Close this and open it again.';
    case 'subject_gone':
      return 'This was deleted since you opened it.';
    case 'blocked':
      return 'A route still ends here, so it cannot come off the map.';
    case 'busy':
      return 'Another save was in progress. Try again.';
    case 'bad_payload':
    case 'payload_incomplete':
      return 'The draft was refused as incomplete. Nothing was saved.';
    default:
      // The code says which rule refused; the editor gets what to do, the console the code.
      console.warn(`A draft save was refused: ${r.code}`);
      return 'Nothing was saved. Refresh and try again.';
  }
}
