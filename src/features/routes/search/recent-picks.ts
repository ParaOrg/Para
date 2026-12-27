import { kindWords } from './area-words';
import type { CommuterResult } from './commuter-groups';
import {
  readKeptList,
  withKept,
  withoutKept,
  writeKeptList,
  type GetKeptStorage,
  type KeptListSpec,
} from './kept-list';
import { recentPickSchema, type RecentPick } from './recent-pick-schema';
import type { RouteMatch } from './route-search';
import { areaDetail, boxToOpen } from './search-rows';
import type { Hotspot } from '../model/hotspots';

/*
 * The commuter's recent picks (commuter search, ticket 03): the last places and routes picked in
 * search, newest first, kept on this phone only. Never a Go here trip.
 */

/** Where the list is kept in this browser, and the most it keeps. */
export const RECENT_PICKS_KEY = 'para-recent-searches';
export const MAX_RECENT_PICKS = 8;

export type { RecentPick };

const SPEC: KeptListSpec<RecentPick> = {
  key: RECENT_PICKS_KEY,
  schema: recentPickSchema,
  max: MAX_RECENT_PICKS,
  name: 'recent searches',
};

/** The kept list, newest first; one that cannot be read or is not Para's list reads as none. */
export const readRecentPicks = (storage: GetKeptStorage): RecentPick[] =>
  readKeptList(storage, SPEC);

/** Keeps the list; an empty one takes the key away. */
export const writeRecentPicks = (storage: GetKeptStorage, list: readonly RecentPick[]): void =>
  writeKeptList(storage, SPEC, list);

/** The list with a pick put first: once, however often picked, MAX_RECENT_PICKS at most. */
export const withRecentPick = (list: readonly RecentPick[], pick: RecentPick): RecentPick[] =>
  withKept(list, pick, MAX_RECENT_PICKS);

/** The list without one pick. */
export const withoutRecentPick = (list: readonly RecentPick[], key: string): RecentPick[] =>
  withoutKept(list, key);

/** A picked row as a recent pick: its name and kind as the row said them, and what it opens. */
export function recentPickOf(row: CommuterResult): RecentPick {
  if (row.type === 'route') {
    const { routeId, name, vehicle } = row.match;
    const open = { kind: 'route', routeId } as const;
    const detail = vehicle ? `Route · ${kindWords(row)}` : kindWords(row);
    return { key: `route:${routeId}`, name, detail, open };
  }
  if (row.type === 'place') {
    const box = boxToOpen(row.match);
    const open = { kind: 'hotspot', hotspotId: box.id } as const;
    const detail = kindWords(row);
    return { key: `hotspot:${box.id}`, name: row.match.place.label, detail, open };
  }
  if (row.type === 'landmark') {
    const { id, name, kind, point, reach } = row.match.landmark;
    const open = { kind: 'landmark', id, landmarkKind: kind, point, reach } as const;
    return { key: `landmark:${id}`, name, detail: kindWords(row), open };
  }
  if (row.type === 'area') {
    const { area, label, parentName } = row.match;
    const open = { kind: 'area', area, parentName } as const;
    return { key: `area:${area.id}`, name: label, detail: areaDetail(row.match), open };
  }
  const { id, label, detail, point, box } = row.match.spot;
  return { key: `street:${id}`, name: label, detail, open: { kind: 'street', id, point, box } };
}

const NO_ROUTE = () => null;

/**
 * A recent pick as the row it was, to open as a result row opens it; null for a box or a route no
 * longer on the published map, which the list then leaves out.
 */
export function rowOfRecentPick(
  { name, detail, open }: RecentPick,
  hotspotById: (id: string) => Hotspot | undefined,
  routeById: (id: string) => RouteMatch | null = NO_ROUTE,
): CommuterResult | null {
  const match = { quality: 'whole', distanceM: null } as const;
  if (open.kind === 'route') {
    const route = routeById(open.routeId);
    return route && { type: 'route', match: route };
  }
  if (open.kind === 'hotspot') {
    const hotspot = hotspotById(open.hotspotId);
    if (!hotspot) return null;
    const place = { key: open.hotspotId, label: name, hotspots: [hotspot], terms: [name] };
    return {
      type: 'place',
      match: { ...match, place, matchedTerm: name },
      vehicles: [],
      note: null,
    };
  }
  if (open.kind === 'landmark') {
    const { id, landmarkKind: kind, point, reach } = open;
    const landmark = { id, name, kind, point, reach, aliases: [] };
    return { type: 'landmark', match: { ...match, landmark, foldedNames: [], matchedTerm: name } };
  }
  if (open.kind === 'area') {
    const { area, parentName } = open;
    return { type: 'area', match: { ...match, area, label: name, parentName } };
  }
  const spot = { id: open.id, label: name, detail, point: open.point, box: open.box };
  return { type: 'spot', match: { spot, distanceM: null } };
}

/** A recent pick that still opens, beside the row it opens as. */
export interface ListedPick {
  recent: RecentPick;
  row: CommuterResult;
}

/** The picks that still open, newest first: a gone one is pruned, so it takes none of the 8. */
export const listRecentPicks = (
  list: readonly RecentPick[],
  hotspotById: (id: string) => Hotspot | undefined,
  routeById?: (id: string) => RouteMatch | null,
): ListedPick[] =>
  list.flatMap((recent) => {
    const row = rowOfRecentPick(recent, hotspotById, routeById);
    return row ? [{ recent, row }] : [];
  });
