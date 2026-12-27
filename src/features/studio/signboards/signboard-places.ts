import { hotspotLabel, type Hotspot, type HotspotKind } from '@/features/routes/model/hotspots';
import { foldForSearch } from '@/features/routes/model/place-search';
import { placeKey } from '@/features/routes/model/places';

import type { Signboard } from '../data/signboard-library-read';
import { placeSummary } from '../panels/place-summary';
import type { Place } from '../panels/places';

/** The hotspots of `ids` that are on the map, in the order the map lists them. */
export const hotspotsOf = <S extends Hotspot>(
  ids: readonly string[],
  hotspots: readonly S[],
): S[] => {
  const wanted = new Set(ids);
  return hotspots.filter((hotspot) => wanted.has(hotspot.id));
};

/** The places of a signboard's hotspots by name, each once: SM Fairview's six boxes are one. */
export function placeNames(ids: readonly string[], hotspots: readonly Hotspot[]): string[] {
  const names = new Map<string, string>();
  for (const hotspot of hotspotsOf(ids, hotspots)) {
    const key = placeKey(hotspot);
    if (!names.has(key)) names.set(key, hotspotLabel(hotspot));
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b));
}

/** What a place is called and coloured by: a terminal where it has one. */
export const kindOfPlace = (place: Pick<Place, 'terminals'>): HotspotKind =>
  place.terminals.length > 0 ? 'terminal' : 'hintuan';

/** Every box of the places `ids` belong to: a signboard on one hintuan is on its whole area. */
export function areaBoxes<S extends Hotspot>(ids: readonly string[], hotspots: readonly S[]): S[] {
  const keys = new Set(hotspotsOf(ids, hotspots).map(placeKey));
  return hotspots.filter((hotspot) => keys.has(placeKey(hotspot)));
}

/**
 * A signboard's places as its row says them: "Tala, Malaria", one alone with what it is made of,
 * "Cubao · 8 hintuans", or that it has none.
 */
export function placesLine(ids: readonly string[], hotspots: readonly Hotspot[]): string {
  const names = placeNames(ids, hotspots);
  if (names.length === 0) return 'No area yet';
  const boxes = areaBoxes(ids, hotspots);
  return names.length === 1 && boxes.length > 1
    ? `${names[0]} · ${placeSummary(boxes)}`
    : names.join(', ');
}

/** Which signboards the library lists: all of them, or those with no area yet. */
export type LibraryFilter = 'all' | 'no-area';

/** The signboards whose name, or a hotspot's, has what was typed, accents and case aside. */
export function matchingSignboards(
  signboards: readonly Signboard[],
  hotspots: readonly Hotspot[],
  search: string,
): Signboard[] {
  const typed = foldForSearch(search);
  if (!typed) return [...signboards];
  return signboards.filter((signboard) =>
    [
      signboard.name,
      ...hotspotsOf(signboard.hotspotIds, hotspots).flatMap((h) => [h.name, hotspotLabel(h)]),
    ].some((name) => foldForSearch(name).includes(typed)),
  );
}

/** Places matching what was typed, those starting with it first, less the ones chosen. */
export function matchingPlaces(
  places: readonly Place[],
  chosenIds: ReadonlySet<string>,
  search: string,
): Place[] {
  const typed = foldForSearch(search);
  if (!typed) return [];
  const starts = (place: Place) => Number(foldForSearch(place.label).startsWith(typed));
  return places
    .filter((place) => !place.boxes.some((box) => chosenIds.has(box.id)))
    .filter((place) =>
      [place.label, ...place.boxes.map((box) => box.name)].some((name) =>
        foldForSearch(name).includes(typed),
      ),
    )
    .sort((a, b) => starts(b) - starts(a));
}

/**
 * The chosen hotspots with a place put in, or taken out when it was in: a place's boxes, one each
 * side of a road or of a terminal, are chosen together, and any one of them stands for the whole.
 */
export function withPlaceToggled(chosenIds: readonly string[], place: Place): string[] {
  const boxIds = place.boxes.map((box) => box.id);
  const isChosen = boxIds.some((id) => chosenIds.includes(id));
  const others = chosenIds.filter((id) => !boxIds.includes(id));
  return isChosen ? others : [...others, ...boxIds];
}

/** A picture and where it belongs: a signboard of the library, or one being made. */
export interface Board {
  src: string;
  hotspotIds: readonly string[];
}

/** The boards over one place on the map: the first drawn, the rest counted. */
export interface PlaceBoards<TBoard extends Board = Board> {
  key: string;
  hotspot: Hotspot;
  signboards: TBoard[];
}

/**
 * Where the library's boards stand on the map: one mark a place, over the first box any of its
 * signboards has. `signboards` in the order the list has them, so the first is the one drawn.
 */
export function boardsByPlace<TBoard extends Board>(
  signboards: readonly TBoard[],
  hotspots: readonly Hotspot[],
): PlaceBoards<TBoard>[] {
  const byKey = new Map<string, PlaceBoards<TBoard>>();
  for (const signboard of signboards)
    for (const hotspot of hotspotsOf(signboard.hotspotIds, hotspots)) {
      const key = placeKey(hotspot);
      const mark = byKey.get(key) ?? { key, hotspot, signboards: [] };
      if (!mark.signboards.includes(signboard)) mark.signboards.push(signboard);
      byKey.set(key, mark);
    }
  return [...byKey.values()];
}

/** The box a signboard is pointed out at: one the direction passes, else its first on the map. */
export function boxToPointAt(
  signboard: Signboard,
  passed: readonly Hotspot[],
  hotspots: readonly Hotspot[],
): Hotspot | null {
  const own = hotspotsOf(signboard.hotspotIds, hotspots);
  const keys = new Set(own.map(placeKey));
  return passed.find((hotspot) => keys.has(placeKey(hotspot))) ?? own[0] ?? null;
}
