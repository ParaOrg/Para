import * as z from 'zod/mini';

import { lngLatSchema } from '@/features/routes/model/geojson-schema';
import { areaSchema } from '@/features/routes/published/area-file-schema';
import {
  readKeptList,
  withKept,
  withoutKept,
  writeKeptList,
  type GetKeptStorage,
  type KeptListSpec,
} from '@/features/routes/search/kept-list';
import { searchIconKindSchema } from '@/features/routes/search/search-row-facts-type';
import { boxToOpen, rowKey, type SearchRow } from '@/features/routes/search/search-rows';

import { isPastedSpot, pickedFacts } from './search-row-facts';

/** The most recent searches kept for an editor: a short list, the newest first. */
export const MAX_RECENT_SEARCHES = 8;

/** What a recent search does when picked again: a hotspot's own pick, an area's, or the camera. */
// A plain union: TypeScript still narrows on `type`, and the zod the public page loads stays as it is.
const recentTargetSchema = z.union([
  z.object({ type: z.literal('hotspot'), hotspotId: z.string() }),
  z.object({ type: z.literal('area'), area: areaSchema }),
  // A street's box, so picking it again fits the camera to it as the first pick did; older lists
  // have none, and read as before.
  z.object({
    type: z.literal('point'),
    box: z.optional(z.tuple([z.number(), z.number(), z.number(), z.number()])),
  }),
]);

/** One result an editor picked, as its row showed it, and where it is. */
const recentSearchSchema = z.object({
  /** The row's key: the same result picked again takes the old entry's place. */
  key: z.string(),
  icon: searchIconKindSchema,
  label: z.string(),
  detail: z.string(),
  line: z.nullable(z.string()),
  point: lngLatSchema,
  target: recentTargetSchema,
});
export type RecentSearch = z.infer<typeof recentSearchSchema>;

/** Each editor's list under a key of their own: editors sharing a computer keep theirs apart. */
export const recentSearchesKey = (editorId: string): string =>
  `para-studio-recent-searches:${editorId}`;

const recentSpec = (editorId: string): KeptListSpec<RecentSearch> => ({
  key: recentSearchesKey(editorId),
  schema: recentSearchSchema,
  max: MAX_RECENT_SEARCHES,
  name: 'recent searches',
});

/** An editor's recent searches, newest first; what is not Para's list reads as none. */
export function readRecentSearches(storage: GetKeptStorage, editorId: string): RecentSearch[] {
  return readKeptList(storage, recentSpec(editorId));
}

/** Keeps an editor's list; an empty one is taken away. */
export function writeRecentSearches(
  storage: GetKeptStorage,
  editorId: string,
  recents: readonly RecentSearch[],
): void {
  writeKeptList(storage, recentSpec(editorId), recents);
}

/** The list with a pick put first: once, however often it was picked, MAX_RECENT_SEARCHES at most. */
export function withRecentSearch(
  recents: readonly RecentSearch[],
  picked: RecentSearch,
): RecentSearch[] {
  return withKept(recents, picked, MAX_RECENT_SEARCHES);
}

/** The list without one search. */
export function withoutRecentSearch(recents: readonly RecentSearch[], key: string): RecentSearch[] {
  return withoutKept(recents, key);
}

/** A picked row as a recent search. A pasted spot is kept by its coordinates, each spot its own. */
export function recentSearchOf(row: SearchRow): RecentSearch {
  const { icon, label, detail, line } = pickedFacts(row);
  const key = isPastedSpot(row) ? `pasted:${label}` : rowKey(row);
  const facts = { key, icon, label, detail, line };
  if (row.type === 'place') {
    const box = boxToOpen(row.match);
    const target = { type: 'hotspot', hotspotId: box.id } as const;
    return { ...facts, point: box.point.coordinates, target };
  }
  if (row.type === 'area') {
    const { area } = row.match;
    return { ...facts, point: area.label, target: { type: 'area', area } };
  }
  if (row.type === 'spot') {
    const { point, box } = row.match.spot;
    return { ...facts, point, target: box ? { type: 'point', box } : { type: 'point' } };
  }
  return { ...facts, point: row.match.landmark.point, target: { type: 'point' } };
}
