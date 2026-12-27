import { beside } from '@/features/routes/model/beside-slot';
import { endBoxesAlong } from '@/features/routes/model/end-boxes';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { ServedRoute } from '@/features/routes/model/routes';
import { withDirections } from '@/features/routes/model/skips-box';
import { drawnFromTheEnd, timelineFor, type TimelineRow } from '@/features/routes/model/timeline';
import { splitAtEnds, type EndsTimeline } from '@/features/routes/model/trip-timeline';
import type { LngLat } from '@/shared/utils/geo';

/** The id a line being drawn is linked by here: it has none until it is saved. */
const DRAWN = 'drawn';

/** The line being drawn as its boxes ask of it. */
const riderOf = (route: ServedRoute, head: Hotspot, tail: Hotspot) => ({
  id: DRAWN,
  route: { ...route, headHotspotId: head.id, tailHotspotId: tail.id },
});

/**
 * A line being drawn as its timeline (timelineFor), its rows past its ends
 * apart as a saved trip's are: the save panel's Route line. `line` as drawn;
 * `along`, the hintuans it stops at, are what its links will be.
 */
export function drawnTimeline(
  [head, tail]: readonly [Hotspot | null | undefined, Hotspot | null | undefined],
  reversed: boolean,
  along: readonly Hotspot[],
  line: readonly LngLat[],
  hotspots: readonly Hotspot[],
  route: ServedRoute,
): EndsTimeline {
  const [from, to] = reversed ? [tail, head] : [head, tail];
  const isBack = !!from && !!to && line.length > 1 && drawnFromTheEnd(line[0], from, to);
  const travel = isBack ? [...line].reverse() : line;
  const ends = from && to ? { rider: riderOf(route, from, to), head: from, tail: to } : null;
  const links = along.map((s) => ({ hotspotId: s.id, directionId: DRAWN, sequence: 0 }));
  const boxes = withDirections([...hotspots], links);
  const timeline = timelineFor(head, tail, reversed, along, line[0]);
  const travelEnds = { from: from ?? undefined, to: to ?? undefined };
  const besideM = (row: TimelineRow) =>
    beside()?.metres(travel, hotspots, route, travelEnds, row.id) ?? null;
  return splitAtEnds(timeline, boxes, endBoxesAlong(travel, boxes, ends), besideM);
}
