import * as z from 'zod/mini';

import { kindWords } from './area-words';
import {
  readKeptList,
  withKept,
  withoutKept,
  writeKeptList,
  type GetKeptStorage,
  type KeptListSpec,
} from './kept-list';
import { areaDetail, boxToOpen, type SearchRow } from './search-rows';
import { lngLatSchema } from '../model/geojson-schema';
import type { Hotspot } from '../model/hotspots';
import { areaSchema } from '../published/area-file-schema';
import { landmarkKindSchema } from '../published/landmark-file-schema';

/*
 * The commuter's recent picks (commuter search, ticket 03): the last places picked in search,
 * newest first, kept on this phone only. Never a Go here trip.
 */

/** Where the list is kept in this browser, and the most it keeps. */
export const RECENT_PICKS_KEY = 'para-recent-searches';
export const MAX_RECENT_PICKS = 8;

/** What a recent pick opens again: a Para box, a landmark, an area or a street. */
const recentOpenSchema = z.union([
  z.object({ kind: z.literal('hotspot'), hotspotId: z.string() }),
  z.object({
    kind: z.literal('landmark'),
    id: z.string(),
    landmarkKind: landmarkKindSchema,
    point: lngLatSchema,
    /** Where its routes near here look from: its point, and a street's points along it. */
    reach: z.array(lngLatSchema),
  }),
  z.object({ kind: z.literal('area'), area: areaSchema, parentName: z.nullable(z.string()) }),
  z.object({
    kind: z.literal('street'),
    id: z.string(),
    point: lngLatSchema,
    box: z.optional(z.tuple([z.number(), z.number(), z.number(), z.number()])),
  }),
]);

/** One pick, as its row said it when it was picked, and what it opens. */
const recentPickSchema = z.object({
  /** What it opens, as one key: the same place picked again takes the old entry's place. */
  key: z.string(),
  name: z.string(),
  /** Its kind in words ("LRT-2 station", "Mall"), as the row said it. */
  detail: z.string(),
  open: recentOpenSchema,
});
export type RecentPick = z.infer<typeof recentPickSchema>;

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
export function recentPickOf(row: SearchRow): RecentPick {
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

/**
 * A recent pick as the row it was, to open as a result row opens it; null for a box no longer on
 * the published map, which the list then leaves out.
 */
export function rowOfRecentPick(
  { name, detail, open }: RecentPick,
  hotspotById: (id: string) => Hotspot | undefined,
): SearchRow | null {
  const match = { quality: 'whole', distanceM: null } as const;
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
  row: SearchRow;
}

/** The picks that still open, newest first: a gone box is pruned, so it takes none of the 8. */
export const listRecentPicks = (
  list: readonly RecentPick[],
  hotspotById: (id: string) => Hotspot | undefined,
): ListedPick[] =>
  list.flatMap((recent) => {
    const row = rowOfRecentPick(recent, hotspotById);
    return row ? [{ recent, row }] : [];
  });
