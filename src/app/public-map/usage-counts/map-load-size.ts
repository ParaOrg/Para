import type { UsageNote } from '@/shared/lib/usage-note-schema';

/** How long the map took, in the note's six sizes. */
export type MapLoad = NonNullable<UsageNote['mapLoad']>;

const SIZES = ['2', '4', '8', '15', '30'] as const satisfies readonly MapLoad[];
/** A page left sooner than this with no map says nothing about the map. */
const TOO_SOON_MS = 4000;

/** The size for a map drawn `ms` after the page began; over 30 seconds reads as not drawn. */
export function mapLoadWhenDrawn(ms: number): MapLoad {
  return SIZES.find((seconds) => ms <= Number(seconds) * 1000) ?? 'none';
}

/** The size for a page left `ms` after it began with the map not drawn; null, too soon to say. */
export function mapLoadWhenLeft(ms: number): MapLoad | null {
  return ms < TOO_SOON_MS ? null : 'none';
}
