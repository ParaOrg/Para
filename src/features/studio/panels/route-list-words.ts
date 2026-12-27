import { listedDepartures, type Listing, type WayRule } from '@/features/routes/model/departures';
import {
  MODES,
  passesModePicks,
  type Mode,
  type ModePicks,
} from '@/features/routes/model/mode-filter';
import type { Direction } from '@/features/routes/model/routes';
import { directionLine, isLoop } from '@/features/routes/model/routes';

import { boundOf, type Bound } from './direction-tabs';

/** What a route list shows: the routes under a tap, and the way round it shows them. */
export interface ListShown<V extends Direction> {
  routes: readonly V[];
  back: boolean;
  listing: Listing;
  way: WayRule;
}

/** The directions a list shows, one row each, whatever they ride. */
export function listedDirections<V extends Direction>(shown: ListShown<V>): V[] {
  const places = listedDepartures(shown.routes, shown.back, shown.listing, shown.way);
  return places.flatMap((place) => place.directions.map(({ v }) => v));
}

/** A kind of ride in the list, and how many of its rows ride it. */
export interface VehicleCount {
  mode: Mode;
  count: number;
}

/** The vehicles a list can be narrowed to: those in it, and any still picked with none this way round. */
export function vehiclesIn(directions: readonly Direction[], picks: ModePicks): VehicleCount[] {
  return MODES.map((mode) => ({
    mode,
    count: directions.filter((v) => passesModePicks(v, [mode])).length,
  })).filter(({ mode, count }) => count > 0 || picks.includes(mode));
}

const some = (count: number, thing: string): string => `${count} ${thing}${count === 1 ? '' : 's'}`;

const WHERE = {
  'every-line': 'on this road',
  'way-round': 'that share an end',
  'both-ways': 'of this route',
} satisfies Record<Listing, string>;

/** The list's heading: "9 routes on this road", or what a tap hit where a hotspot stands too. */
export function listTitle(routeCount: number, hotspotCount: number, listing: Listing): string {
  if (hotspotCount === 0) {
    const thing = listing === 'both-ways' ? 'direction' : 'route';
    return `${some(routeCount, thing)} ${WHERE[listing]}`;
  }
  const hotspots = some(hotspotCount, 'hotspot');
  return routeCount === 0
    ? `${hotspots} here`
    : `${hotspots} and ${some(routeCount, 'route')} here`;
}

const GOING = {
  Northbound: 'Going north',
  Southbound: 'Going south',
  Eastbound: 'Going east',
  Westbound: 'Going west',
} satisfies Record<Bound, string>;

/** The way most of the listed routes go, from end to end; null where none has one. */
export function goingWords(directions: readonly Direction[]): string | null {
  const counts = new Map<Bound, number>();
  for (const v of directions) {
    const bound = isLoop(v) ? null : boundOf(directionLine(v));
    if (bound) counts.set(bound, (counts.get(bound) ?? 0) + 1);
  }
  const [most] = [...counts].sort(([, a], [, b]) => b - a);
  return most ? GOING[most[0]] : null;
}

/** Each vehicle as an empty list names it: "No bus routes here". */
const NO_SUCH = {
  jeep: 'jeep',
  ejeep: 'e-jeep',
  uv: 'UV Express',
  bus: 'bus',
  p2p: 'P2P',
  train: 'train',
  ferry: 'ferry',
} satisfies Record<Mode, string>;

/** What a list says when its picks leave nothing: "No bus routes here", "No jeep or bus routes here". */
export function noneWords(picks: ModePicks): string {
  const names = picks.map((mode) => NO_SUCH[mode]);
  const last = names.pop() ?? '';
  return `No ${names.length > 0 ? `${names.join(', ')} or ${last}` : last} routes here`;
}
