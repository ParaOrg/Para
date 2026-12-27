import type { Hotspot } from '@/features/routes/model/hotspots';
import { hotspotsInside } from '@/features/routes/search/area-hotspots';

import type { Signboard } from '../data/signboard-library-read';
import type { City } from '../data/use-cities-query';

/** Which boards the collection lists: every one, a city's by its id, or those with no city yet. */
export type CityChoice = 'all' | 'no-city' | (string & {});

/**
 * The city each signboard is in, by the signboard's id: the one most of its hotspots stand in, the
 * first by name when two hold as many. None for a board with no hotspot, or outside every city.
 */
export function citiesOfSignboards(
  signboards: readonly Signboard[],
  hotspots: readonly Hotspot[],
  cities: readonly City[],
): ReadonlyMap<string, City> {
  const byName = [...cities].sort((a, b) => a.name.localeCompare(b.name));
  const insideOf = byName.map((city) => ({
    city,
    ids: new Set(hotspotsInside(city.outline, hotspots).map((hotspot) => hotspot.id)),
  }));
  const found = new Map<string, City>();
  for (const signboard of signboards) {
    let most = 0;
    for (const { city, ids } of insideOf) {
      const count = signboard.hotspotIds.filter((id) => ids.has(id)).length;
      if (count > most) {
        most = count;
        found.set(signboard.id, city);
      }
    }
  }
  return found;
}

/** One city's boards, or those with none yet. */
export interface CityGroup<TBoard> {
  key: CityChoice;
  name: string;
  boards: TBoard[];
}

/** Boards by city, the city with the most first; those with none yet are last. */
export function groupedByCity<TBoard extends { signboard: Pick<Signboard, 'id'> }>(
  boards: readonly TBoard[],
  cityOf: ReadonlyMap<string, Pick<City, 'id' | 'name'>>,
): CityGroup<TBoard>[] {
  const groups = new Map<string, CityGroup<TBoard>>();
  const without: TBoard[] = [];
  for (const board of boards) {
    const city = cityOf.get(board.signboard.id);
    if (!city) {
      without.push(board);
      continue;
    }
    const group = groups.get(city.id) ?? { key: city.id, name: city.name, boards: [] };
    group.boards.push(board);
    groups.set(city.id, group);
  }
  const inOrder = [...groups.values()].sort(
    (a, b) => b.boards.length - a.boards.length || a.name.localeCompare(b.name),
  );
  return without.length > 0
    ? [...inOrder, { key: 'no-city', name: 'No city yet', boards: without }]
    : inOrder;
}
