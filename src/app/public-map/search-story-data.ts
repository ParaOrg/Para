import { NEARBY_STORY_PLACES } from '@/features/routes/cards/nearby-routes-story-data';
import type { Hotspot } from '@/features/routes/model/hotspots';

import { tripSheet } from './trip-back-room';

/* What the commuter's search looks through in its stories (search-story-harness.tsx). Sample data. */

export const NOTHING = () => undefined;
const HINTUANS = NEARBY_STORY_PLACES.map((place) => place.hotspot);
/** The places to board near, and a terminal, which the Terminals chip lists. */
export const HOTSPOTS: Hotspot[] = [
  ...HINTUANS,
  { ...HINTUANS[0], id: 'sm-terminal', name: 'SM Fairview Terminal', kind: 'terminal' },
];
export const LINKS = NEARBY_STORY_PLACES.flatMap(({ hotspot, directions }) =>
  directions.map(({ id }, sequence) => ({ hotspotId: hotspot.id, directionId: id, sequence })),
);
export const DIRECTIONS = NEARBY_STORY_PLACES.flatMap((place) => [...place.directions]);
/** Go here over the stories' routes, which go nowhere near: no way there, so no trip to open. */
export const GO_HERE = {
  page: {
    index: { directions: DIRECTIONS, hotspots: HOTSPOTS, links: LINKS },
    hotspotsAlong: () => [],
    loadLine: () => Promise.resolve(null),
    isDiscounted: false,
    onOpenWay: NOTHING,
  },
  trip: {
    sheet: tripSheet(false, false),
    onBack: NOTHING,
    onReplan: NOTHING,
    onClose: NOTHING,
    onShown: NOTHING,
  },
};
