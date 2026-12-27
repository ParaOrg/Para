import { distanceToPlace, foldForSearch, type SearchPlace } from './place-search';
import type { Landmark } from '../published/landmark-file-schema';

/*
 * Whether a landmark is one of Para's own places (.scratch/place-search, decision 9), so search
 * lists it once, as the place.
 */

/** A landmark this close to a place of the same name is that place, not a second row. */
export const SAME_PLACE_M = 250;

/** A landmark beside its names folded once: what isParaPlace compares, never folded again. */
export interface FoldedLandmark {
  landmark: Landmark;
  foldedNames: readonly string[];
}

/** Para's places by each of their names, folded: what a landmark's names are looked up in. */
export type ParaPlaceNames = ReadonlyMap<string, readonly SearchPlace[]>;

/**
 * The places by their folded names, gathered once per list of places: the studio checks every
 * landmark a short query matches (thousands for "s"), and folding every place's names again for
 * each of them would cost seconds a keystroke.
 */
export function paraPlaceNames(places: readonly SearchPlace[]): ParaPlaceNames {
  const byName = new Map<string, SearchPlace[]>();
  for (const place of places) {
    for (const term of place.terms) {
      const folded = foldForSearch(term);
      byName.set(folded, [...(byName.get(folded) ?? []), place]);
    }
  }
  return byName;
}

/** Whether a landmark is a Para place already: one of its names is the place's, within SAME_PLACE_M. */
export function isParaPlace(
  { landmark, foldedNames }: FoldedLandmark,
  placeNames: ParaPlaceNames,
): boolean {
  return foldedNames.some((folded) =>
    (placeNames.get(folded) ?? []).some(
      (place) => distanceToPlace(landmark.point, place) <= SAME_PLACE_M,
    ),
  );
}
