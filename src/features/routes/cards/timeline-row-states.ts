import type { TimelineRowState } from './route-stops-timeline-row';
import type { RideRows } from '../model/ride-rows';

/**
 * Each row's state on the timeline (RouteStopsTimeline, 4611:10957), top to bottom: the rows
 * before the Start (`before` of them), the origin, the hintuans, the destination, and the rows past
 * the End (`after`). With no ride picked, every row Rest; with one, the rows outside it Unselected,
 * its own ends Selected (at the timeline's ends) or SelectedTop / SelectedBottom (mid-timeline), and
 * the rows between Rest. A start alone is no ride yet: its row stands alone, Unselected, as the rest.
 */
export function timelineRowStates(
  hintuanCount: number,
  ride: RideRows | null,
  isStartAlone = false,
  { before, after }: { before: number; after: number } = { before: 0, after: 0 },
): TimelineRowState[] {
  // Positions as rideRows counts them: the origin -1, the destination the hintuans' count.
  const [top, bottom] = [-1 - before, hintuanCount + after];
  const rows = Array.from({ length: bottom - top + 1 }, (_, i) => top + i);
  if (isStartAlone) return rows.map(() => 'unselected');
  if (!ride) return rows.map(() => 'rest');
  const isInRide = (r: number) =>
    ride.wraps ? r <= ride.last || r >= ride.first : r >= ride.first && r <= ride.last;
  return rows.map((r) => {
    if (!isInRide(r)) return 'unselected';
    if (r === ride.first) return r === top ? 'selected' : 'selectedTop';
    if (r === ride.last) return r === bottom ? 'selected' : 'selectedBottom';
    return 'rest';
  });
}
