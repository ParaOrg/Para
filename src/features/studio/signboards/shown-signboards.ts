import type { Hotspot } from '@/features/routes/model/hotspots';
import { placeKey } from '@/features/routes/model/places';

import type { Signboard } from '../data/signboard-library-read';
import { signboardUrl } from '../data/signboards';

/** A signboard a direction shows, as one row however many of its files are listed. */
export interface ShownSignboard {
  /** Its first listed file: what stays the same as the list is reordered. */
  key: string;
  /** Null for a listed file the library does not know. */
  signboard: Signboard | null;
  /** The files listed of it, in order. */
  fileNames: readonly string[];
  /** Its picture's address. */
  src: string;
}

/** What a direction's list of files shows, in the order commuters see it, each signboard once. */
export function shownSignboards(
  listed: readonly string[],
  signboards: readonly Signboard[],
): ShownSignboard[] {
  const rows = new Map<string, ShownSignboard>();
  for (const fileName of listed) {
    const signboard = signboards.find((s) => s.fileNames.includes(fileName)) ?? null;
    const id = signboard?.id ?? fileName;
    const row = rows.get(id);
    rows.set(id, {
      key: row?.key ?? fileName,
      signboard,
      src: signboard?.src ?? signboardUrl(fileName),
      fileNames: [...(row?.fileNames ?? []), fileName],
    });
  }
  return [...rows.values()];
}

/**
 * The signboards a direction is offered: in the library, not on, and at a place it passes. In the
 * order it passes those places. A place, not a box: a box drawn later across the road is the same
 * place, and its routes are offered the place's signboards too.
 */
export function offeredSignboards(
  shown: readonly ShownSignboard[],
  signboards: readonly Signboard[],
  passed: readonly Hotspot[],
  hotspots: readonly Hotspot[],
): Signboard[] {
  const shownIds = new Set(shown.map((row) => row.signboard?.id));
  const passedKeys = passed.map(placeKey);
  const keyOf = new Map(hotspots.map((hotspot) => [hotspot.id, placeKey(hotspot)]));
  const firstPassed = (signboard: Signboard) => {
    const keys = new Set(signboard.hotspotIds.map((id) => keyOf.get(id)));
    return passedKeys.findIndex((key) => keys.has(key));
  };
  return signboards
    .filter((s) => !s.isTakenOut && !shownIds.has(s.id))
    .map((signboard) => ({ signboard, at: firstPassed(signboard) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ signboard }) => signboard);
}
