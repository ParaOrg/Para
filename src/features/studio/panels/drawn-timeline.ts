import { beside } from '@/features/routes/model/beside-slot';
import { endBoxesAlong } from '@/features/routes/model/end-boxes';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { ServedRoute } from '@/features/routes/model/routes';
import { drawnFromTheEnd, timelineFor, type TimelineRow } from '@/features/routes/model/timeline';
import { splitAtEnds, type EndsTimeline } from '@/features/routes/model/trip-timeline';
import type { LngLat } from '@/shared/utils/geo';

/**
 * A line being drawn as its timeline (timelineFor), its rows past its ends
 * apart as a saved trip's are: the save panel's Route line. `line` as drawn.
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
  const ends = from && to ? { route, head: from, tail: to } : null;
  const timeline = timelineFor(head, tail, reversed, along, line[0]);
  const travelEnds = { from: from ?? undefined, to: to ?? undefined };
  const besideM = (row: TimelineRow) =>
    beside()?.metres(travel, hotspots, route, travelEnds, row.id) ?? null;
  return splitAtEnds(timeline, hotspots, endBoxesAlong(travel, hotspots, ends), besideM);
}
