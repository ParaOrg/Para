import * as z from 'zod/mini';

import { lngLatSchema } from '@/features/routes/model/geojson-schema';
import { areaSchema } from '@/features/routes/published/area-file-schema';
import { boxToOpen, rowKey, type SearchRow } from '@/features/routes/search/search-rows';

import { searchIconKindSchema, searchRowFacts } from './search-row-facts';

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

/** The browser's storage as this module uses it: localStorage, or a stand-in in a check. */
export type RecentStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * How the storage is reached: a function, as reading `localStorage` itself throws where the
 * browser blocks site data, and that must be caught here, not during a render.
 */
export type GetRecentStorage = () => RecentStorage;

/** Each editor's list under a key of their own: editors sharing a computer keep theirs apart. */
export const recentSearchesKey = (editorId: string): string =>
  `para-studio-recent-searches:${editorId}`;

/**
 * An editor's recent searches, newest first. What cannot be read, or is not a list of recent
 * searches, reads as none: a list from an older Para, or one changed by hand, is started afresh.
 */
export function readRecentSearches(storage: GetRecentStorage, editorId: string): RecentSearch[] {
  let stored: string | null;
  try {
    stored = storage().getItem(recentSearchesKey(editorId));
  } catch (error) {
    console.warn('The browser would not give back the recent searches.', error);
    return [];
  }
  if (stored === null) return [];
  try {
    const parsed = z.array(recentSearchSchema).safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data.slice(0, MAX_RECENT_SEARCHES) : [];
  } catch (error) {
    console.warn(
      'The recent searches kept in this browser are not JSON; they start afresh.',
      error,
    );
    return [];
  }
}

/** Keeps an editor's list; an empty one is taken away. */
export function writeRecentSearches(
  storage: GetRecentStorage,
  editorId: string,
  recents: readonly RecentSearch[],
): void {
  const key = recentSearchesKey(editorId);
  try {
    if (recents.length === 0) storage().removeItem(key);
    else storage().setItem(key, JSON.stringify(recents));
  } catch (error) {
    // The list still shows until the page is left; it is only not kept.
    console.warn('The browser would not keep the recent searches.', error);
  }
}

/** The list with a pick put first: once, however often it was picked, MAX_RECENT_SEARCHES at most. */
export function withRecentSearch(
  recents: readonly RecentSearch[],
  picked: RecentSearch,
): RecentSearch[] {
  const others = recents.filter((recent) => recent.key !== picked.key);
  return [picked, ...others].slice(0, MAX_RECENT_SEARCHES);
}

/** The list without one search. */
export function withoutRecentSearch(recents: readonly RecentSearch[], key: string): RecentSearch[] {
  return recents.filter((recent) => recent.key !== key);
}

/** A picked row as a recent search; null for pasted coordinates, which are not searched again. */
export function recentSearchOf(row: SearchRow): RecentSearch | null {
  const { icon, label, detail, line } = searchRowFacts(row);
  if (icon === 'pin') return null;
  const facts = { key: rowKey(row), icon, label, detail, line };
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
