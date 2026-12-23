import type { Bound } from '@/features/routes/geo/box-bound';
import { passIndex } from '@/features/routes/geo/pass';
import type { Ring } from '@/features/routes/geo/ring';
import { travelEndsOf } from '@/features/routes/model/beside-source';
import { wayAtBox } from '@/features/routes/model/bound-rule';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { placeKey } from '@/features/routes/model/places';
import { otherBound } from '@/features/routes/model/rail-codes';
import { directionLine, type DirectionRow } from '@/features/routes/model/routes';
import { hintuansAlong } from '@/features/routes/model/stops-along';

import type { PlaceBox } from './hotspot-save-input';
import { linksThrough } from './hotspots-geometry';

/** A hintuan as drawn and typed, with the bound chosen for it. */
export interface BoundedBox {
  ring: Ring;
  /** Its station line, null for a plain hintuan. */
  line: string | null;
  bound: Bound;
  box: PlaceBox;
  /** Every saved hotspot. */
  hotspots: readonly HotspotRow[];
}

/** What a hintuan's bound does to the directions that would stop there with none. */
export interface BoundPreview {
  /** Those going the other way, which its save leaves out. */
  skipped: DirectionRow[];
  /** Of those, the ones left with no stop at the place: no other box of it, nor their own start or end. */
  lost: DirectionRow[];
  /** Those kept because which way they go past the box is unclear. */
  unclear: DirectionRow[];
  /** Whether none goes the box's way for sure. */
  isUnused: boolean;
}

/**
 * What the bound does, by the rule its save writes the links with
 * (linksThrough), `stopping` being the directions it links. The place's other
 * boxes are asked as their links will be once this one is published
 * (place-links.ts), so a direction another box of the place takes over is
 * skipped but not lost. `lines` are every direction, those near read in full.
 */
export function boundPreview(
  bounded: BoundedBox,
  lines: DirectionRow[],
  stopping: ReadonlySet<string>,
): BoundPreview {
  const linkedOf = (of: DirectionRow[], bound: Bound | null) => {
    const { ring, line, box, hotspots } = bounded;
    const linked = linksThrough(ring, of, line, { box, hotspots }, bound);
    const ids = new Set(linked.map((l) => l.directionId));
    return of.filter((v) => ids.has(v.id));
  };
  const stops = lines.filter((v) => stopping.has(v.id));
  const skipped = linkedOf(
    lines.filter((v) => !stopping.has(v.id)),
    null,
  );
  const eitherWay = new Set(linkedOf(stops, otherBound(bounded.bound)).map((v) => v.id));
  const ways = stops.map((v) => ({ v, ...wayOf(bounded, v, eitherWay.has(v.id)) }));
  return {
    skipped,
    lost: skipped.filter((v) => !stopsElsewhere(bounded, v)),
    unclear: ways.filter(({ way, isOwnEnd }) => way === 'unclear' && !isOwnEnd).map(({ v }) => v),
    isUnused: ways.every(({ way }) => way !== 'its-way'),
  };
}

/**
 * Which way a direction that stops at the box goes past it, and whether it is
 * the direction's own start or end, a stop whichever way. Beside the box there
 * is no pass to read: `isEitherWay`, that it would stop with the opposite
 * bound too, says its way is unclear.
 */
function wayOf(
  { ring, bound, box, hotspots }: BoundedBox,
  v: DirectionRow,
  isEitherWay: boolean,
): { way: ReturnType<typeof wayAtBox>; isOwnEnd: boolean } {
  const line = directionLine(v);
  const ends = travelEndsOf(v, hotspots);
  const isOwnEnd = [ends?.from, ends?.to].some((end) => end?.id === box.id);
  const first = passIndex(line, ring);
  const way = first < 0 ? 'other-way' : wayAtBox(line, ring, bound, first, v.route, ends);
  if (way !== 'other-way' || isOwnEnd) return { way, isOwnEnd };
  return { way: isEitherWay ? 'unclear' : 'its-way', isOwnEnd };
}

/** Whether a direction that skips the box stops at its place all the same. */
function stopsElsewhere({ box, hotspots }: BoundedBox, v: DirectionRow): boolean {
  const place = placeKey(box);
  const others = hotspots.filter((h) => h.id !== box.id && placeKey(h) === place);
  if (others.length === 0) return false;
  const ends = travelEndsOf(v, hotspots);
  if (others.some((h) => h.id === ends?.from?.id || h.id === ends?.to?.id)) return true;
  return hintuansAlong(directionLine(v), others, v.route, ends).length > 0;
}
