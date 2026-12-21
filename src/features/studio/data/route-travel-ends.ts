import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { TravelEnds } from '@/features/routes/model/stops-along';

import type { RouteDraftState } from './route-draft-state';
import type { SaveInput } from './route-save-input';

/**
 * The saved direction's own ends in travel order, as the save leaves its
 * route's ends (servedRouteOf reads the mode the same way): which way the
 * line runs and which places are its ends, for the beside rule
 * (stops-along.ts). Pure, beside the save that asks it (draft-save.ts).
 */
export function routeTravelEnds(
  state: RouteDraftState,
  input: Pick<SaveInput, 'writeRoute' | 'headHotspotId' | 'tailHotspotId' | 'reversed'>,
  hotspots: readonly HotspotRow[],
): TravelEnds {
  const writes = state.directions.length === 0 || input.writeRoute === true;
  const head = writes ? input.headHotspotId : state.route.head_stop_id;
  const tail = writes ? input.tailHotspotId : state.route.tail_stop_id;
  const find = (id: string | null) => hotspots.find((s) => s.id === id);
  const [from, to] = input.reversed ? [tail, head] : [head, tail];
  return { from: find(from), to: find(to) };
}
