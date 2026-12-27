import type { Hotspot } from '@/features/routes/model/hotspots';
import { isLoop, LOOP_WORD, type Direction } from '@/features/routes/model/routes';

import { placeNames } from './signboard-places';
import { directionTitle } from '../common/direction-title';
import type { Ride } from '../common/ride-tones';
import type { Signboard } from '../data/signboard-library-read';
import { directionTabs } from '../panels/direction-tabs';

/** A route that lists a signboard, and which way round. */
export interface SignboardRoute {
  routeId: string;
  /** Its way there by its ends: "Tala to Buendia". */
  name: string;
  /** Its way's name on its tab, "Both ways", or Ikot. */
  ways: string;
  ride: Ride | null;
}

const lists = (direction: Direction, signboard: Pick<Signboard, 'fileNames'>) =>
  (direction.signboards ?? []).some((name) => signboard.fileNames.includes(name));

/** The routes whose directions on the map list the signboard, by name. */
export function routesListing(
  signboard: Pick<Signboard, 'fileNames'>,
  directions: readonly Direction[],
): SignboardRoute[] {
  const byRoute = new Map<string, Direction[]>();
  for (const direction of directions)
    if (lists(direction, signboard))
      byRoute.set(direction.routeId, [...(byRoute.get(direction.routeId) ?? []), direction]);
  return [...byRoute.entries()]
    .map(([routeId, listing]) => {
      const [first] = [...listing].sort((a, b) => Number(a.reversed) - Number(b.reversed));
      const tabs = directionTabs(first, directions);
      const own = tabs.find((tab) => tab.direction.id === first.id)?.label ?? LOOP_WORD;
      return {
        routeId,
        name: directionTitle(first),
        ways: !isLoop(first) && listing.length > 1 ? 'Both ways' : own,
        ride: first.route && { mode: first.route.mode, routeCode: first.route.routeCode },
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** A signboard, and how many routes list it. */
export interface RoutedSignboard {
  signboard: Signboard;
  routes: number;
}

/** Signboards with how many routes list each, the most listed first; the rest as they came. */
export const byRoutes = (
  signboards: readonly Signboard[],
  directions: readonly Direction[],
): RoutedSignboard[] =>
  signboards
    .map((signboard) => ({ signboard, routes: routesListing(signboard, directions).length }))
    .sort((a, b) => b.routes - a.routes);

/** "3 routes", "1 route". */
export const routeCount = (count: number): string => `${count} ${count === 1 ? 'route' : 'routes'}`;

/** A board's areas and routes as its card says them: "Philcoa +1 · 3 routes". */
export function boardDetail(
  ids: readonly string[],
  hotspots: readonly Hotspot[],
  routes: number,
): string {
  const [first = 'No area yet', ...others] = placeNames(ids, hotspots);
  return `${first}${others.length > 0 ? ` +${others.length}` : ''} · ${routeCount(routes)}`;
}

/** Whom a direction's boards are shown to, from its tab's name; a loop has no tab. */
export function shownTo(tabLabel: string | undefined): string {
  if (!tabLabel) return 'Shown to commuters';
  const way = tabLabel.startsWith('To ') ? `to ${tabLabel.slice(3)}` : tabLabel.toLowerCase();
  return `Shown to commuters going ${way}`;
}
