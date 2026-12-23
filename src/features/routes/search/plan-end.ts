import { commuterRowFacts } from './commuter-row-facts';
import { placeSpot } from './place-near';
import { boxToOpen, type SearchRow } from './search-rows';
import type { PlanEnd } from '../model/nearest-para-places';

/** A place found in search as Go here plans with it: its name, its point, and the Para box it is, when it is one. */
export function planEndOf(row: SearchRow): PlanEnd {
  const hotspotId = row.type === 'place' ? boxToOpen(row.match).id : undefined;
  return { name: commuterRowFacts(row, []).label, at: placeSpot(row).point, hotspotId };
}
