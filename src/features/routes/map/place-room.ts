import { heightsFor, shownAt } from '@/shared/ui/sheet-gesture';

import { clearOfRects, roomFromRects, type Room } from './sheet-room';
import { TRIP_OPENS_AT } from '../cards/card-stack';
import { ROUTE_SHEET_SHAPE } from '../cards/route-sheet-shape';

/** The docked panel's width on a wide map (BottomSheet's `dock`). */
const PANEL_PX = 384;

/**
 * The room the place card leaves on a map standing at `map`, worked out before the card is drawn:
 * above a phone's sheet at the height it opens at, right of a wide map's panel. Where a point
 * sits, from the map's middle, and what an area's box is fitted with.
 */
export function roomForPlace(
  map: Room & { height: number },
  isFloating: boolean,
): { offset: [number, number]; padding: Room } {
  const card = isFloating ? { ...map, right: map.left + PANEL_PX } : map;
  const shows = shownAt(TRIP_OPENS_AT, map.height, heightsFor(map.height, ROUTE_SHEET_SHAPE));
  return {
    offset: clearOfRects(map, card, shows),
    padding: roomFromRects(map, card, shows, shows, TRIP_OPENS_AT),
  };
}
