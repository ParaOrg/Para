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
  /** Of those, the ones with no stop at the place: no other box of it, nor their own start or end. */
  lost: DirectionRow[];
  /** Those that still stop because which way they go past the box is unclear. */
  unclear: DirectionRow[];
  /** Those not going its way for sure that still stop because they start or end at the box. */
  ownEnds: DirectionRow[];
  /** Whether no direction stops at the box with this bound. */
  isUnused: boolean;
}

/** Why a direction still stops at the box: it goes its way, its way is unclear, or it starts or ends there. */
type StopReason = 'its-way' | 'unclear' | 'own-end';

/**
 * What the bound does, by the rule its save writes the links with
 * (linksThrough), `stopping` being the directions it links. The place's other
 * boxes are asked as their links will be once this one is published
 * (place-links.ts), so a direction another box of the place takes over is
 * skipped but not lost. `lines` are the directions the outline can reach
 * (nearOutline), read in full. Null until the outline has its three corners:
 * no line passes what is not drawn yet.
 */
export function boundPreview(
  bounded: BoundedBox,
  lines: DirectionRow[],
  stopping: ReadonlySet<string>,
): BoundPreview | null {
  if (bounded.ring.length < 3) return null;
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
  const eitherWay = new Set(linkedOf(stops, otherBound(bounded.bound)));
  const reasons = stops.map((v) => stopReason(bounded, v, eitherWay.has(v)));
  return {
    skipped,
    lost: skipped.filter((v) => !stopsElsewhere(bounded, v)),
    unclear: stops.filter((_, i) => reasons[i] === 'unclear'),
    ownEnds: stops.filter((_, i) => reasons[i] === 'own-end'),
    isUnused: stops.length === 0,
  };
}

/**
 * Why a direction linked to the box stops there. Beside the box there is no
 * pass to read: `isEitherWay`, that it would stop with the opposite bound too,
 * says its way is unclear.
 */
function stopReason(
  { ring, bound, box, hotspots }: BoundedBox,
  v: DirectionRow,
  isEitherWay: boolean,
): StopReason {
  const line = directionLine(v);
  const ends = travelEndsOf(v, hotspots);
  const first = passIndex(line, ring);
  // Beside the line (never an own end, ADR 0013): the opposite bound tells.
  if (first < 0) return isEitherWay ? 'unclear' : 'its-way';
  const way = wayAtBox(line, ring, bound, first, v.route, ends);
  if (way === 'its-way') return way;
  if ([ends?.from, ends?.to].some((end) => end?.id === box.id)) return 'own-end';
  // Passed the other way, it is linked only where another leg runs beside the box.
  return way === 'unclear' || isEitherWay ? 'unclear' : 'its-way';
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
