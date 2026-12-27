import type { Ref } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';

import { CollectionCard } from './collection-card';
import { CollectionCities } from './collection-cities';
import { CollectionGroup } from './collection-group';
import { LibraryListEmpty } from './library-list-empty';
import type { LibraryWay } from './library-way';
import { citiesOfSignboards, groupedByCity, type CityGroup } from './signboard-cities';
import { matchingSignboards } from './signboard-places';
import { boardDetail, byRoutes, type RoutedSignboard } from './signboard-routes';
import type { CollectionView } from './use-collection-view';
import { PanelNote } from '../common/panel-note';
import type { Signboard } from '../data/signboard-library-read';
import type { CitiesRead, City } from '../data/use-cities-query';

export interface CollectionBoardsProps {
  /** Those in the library: none taken out. */
  signboards: readonly Signboard[];
  hotspots: readonly Hotspot[];
  /** Every direction on the map: which routes list a signboard. */
  directions: readonly Direction[];
  /** Read, or that they can't be: the boards are then listed without them. */
  cities: Exclude<CitiesRead, { status: 'loading' }>;
  view: CollectionView;
  /** Opened from a route's card, the way it has on show. */
  way?: LibraryWay;
  /** Given the card last opened, for the window to start on it. */
  startsAtRef?: Ref<HTMLButtonElement>;
  onOpen: (signboardId: string) => void;
}

const FITS = 'fits';
const NO_CITIES: readonly City[] = [];

/**
 * The library's boards by city, with the cities to pick one by (Figma 184:21). Opened from a
 * route, the boards of the places it passes stand first, and again in their cities.
 */
export function CollectionBoards({
  signboards,
  hotspots,
  directions,
  cities,
  view,
  way,
  startsAtRef,
  onOpen,
}: CollectionBoardsProps) {
  const cityOf = citiesOfSignboards(
    signboards,
    hotspots,
    cities.status === 'ready' ? cities.cities : NO_CITIES,
  );
  const inGroups = (boards: readonly RoutedSignboard[]): CityGroup<RoutedSignboard>[] => {
    if (cities.status === 'ready') return groupedByCity(boards, cityOf);
    return boards.length > 0 ? [{ key: 'all', name: 'All signboards', boards: [...boards] }] : [];
  };
  const routed = byRoutes(signboards, directions);
  const choices = cities.status === 'ready' ? inGroups(routed) : [];
  // The city picked may have lost its last board since.
  const city = choices.some(({ key }) => key === view.city) ? view.city : 'all';

  const matching = new Set(
    matchingSignboards(signboards, hotspots, view.search, (s) => cityOf.get(s.id)?.name).map(
      (s) => s.id,
    ),
  );
  const isListed = ({ signboard }: RoutedSignboard) => matching.has(signboard.id);
  const listed = inGroups(routed.filter(isListed)).filter(
    ({ key }) => city === 'all' || key === city,
  );
  const fitting = city === 'all' && way ? byPlace(way.fitting, routed).filter(isListed) : [];
  const groups: CityGroup<RoutedSignboard>[] =
    fitting.length > 0
      ? [{ key: FITS, name: 'Fits this route', boards: fitting }, ...listed]
      : listed;

  // In the group it was pressed in, or wherever it stands by now.
  const isOpened = ({ id }: Signboard) => id === view.opened?.signboardId;
  const withOpened = groups.filter(({ boards }) => boards.some((b) => isOpened(b.signboard)));
  const openedGroup = (withOpened.find(({ key }) => key === view.opened?.group) ?? withOpened.at(0))
    ?.key;

  return (
    <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
      <CollectionCities
        groups={choices}
        total={signboards.length}
        value={city}
        onChange={view.setCity}
      />
      <div
        // Another city's boards are read from the top.
        key={city}
        data-testid="collection-boards"
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-2 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5"
      >
        {cities.status === 'failed' && (
          <PanelNote tone="problem" action={{ label: 'Try again', onPress: cities.retry }}>
            Couldn’t read the cities, so the signboards are all together.
          </PanelNote>
        )}
        {groups.map(({ key, name, boards }) => (
          <CollectionGroup key={key} groupKey={key} name={name} count={boards.length}>
            {boards.map(({ signboard, routes }) => (
              <CollectionCard
                key={signboard.id}
                openRef={key === openedGroup && isOpened(signboard) ? startsAtRef : undefined}
                signboard={signboard}
                detail={boardDetail(signboard.hotspotIds, hotspots, routes)}
                way={way?.status === 'failed' ? undefined : way?.switchOf(signboard)}
                onOpen={() => {
                  view.setOpened({ signboardId: signboard.id, group: key });
                  onOpen(signboard.id);
                }}
              />
            ))}
          </CollectionGroup>
        ))}
        {/* Kept on the page, so what comes in it is heard as the list empties. */}
        <div aria-live="polite" className="empty:hidden sm:my-auto">
          {groups.length === 0 && <LibraryListEmpty reason="no-match" />}
        </div>
      </div>
    </div>
  );
}

/** The boards that fit the way, in the order it passes their places, with their routes counted. */
const byPlace = (
  fitting: readonly Signboard[],
  routed: readonly RoutedSignboard[],
): RoutedSignboard[] =>
  fitting.flatMap(({ id }) => routed.find(({ signboard }) => signboard.id === id) ?? []);
