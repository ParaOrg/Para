import { Button } from '@/design-system/primitives/button';
import type { LngLat } from '@/shared/utils/geo';

import { CheckSpotList } from './check-spot-list';
import type { CheckSpot } from './check-spots';
import type { OsmRoute } from './osm-route-schema';
import { LINE_SOURCE_HINT } from '../drawing/draw-toolbar-look';
import type { EndNames } from '../drawing/end-names';
import { PointMark } from '../drawing/point-mark';

interface OsmRouteHintProps {
  route: OsmRoute;
  /** The names of the drawing's ends (endNames): likely while they have a note. */
  ends: EndNames;
  spots: CheckSpot[];
  /** Takes the camera to a place to check. */
  onLookAt: (at: LngLat) => void;
  onForget: () => void;
}

/**
 * Over the Playground while a drawing came from an OSM route (Figma 5134:2797): which, a legend
 * for A and B on the drawing's ends while they are only likely ends, and the places to check
 * (check-spots.ts), each a button that takes the camera there. The ends' names are said here too,
 * for a screen reader, since the marks are only on the map. A drawing into a route's empty slot
 * has the route's own ends on its marks: no legend then, the names as they are.
 */
export function OsmRouteHint({ route, ends, spots, onLookAt, onForget }: OsmRouteHintProps) {
  const isLikely = ends.startNote !== null;
  return (
    <section aria-label="From an OSM route" className={LINE_SOURCE_HINT}>
      <h2 className="text-base font-bold text-content-primary">
        From OSM: {route.name || `relation ${route.id}`}
      </h2>
      {isLikely ? (
        <div className="flex flex-col gap-1.5">
          <div aria-hidden className="flex gap-4 font-medium text-content-primary">
            <span className="flex items-center gap-1.5">
              <PointMark label="A" /> Start
            </span>
            <span className="flex items-center gap-1.5">
              <PointMark label="B" /> End
            </span>
          </div>
          <p>
            Likely ends, from OSM’s first and last stop. You choose the real ones, A and B, on the
            points list.
          </p>
          <p className="sr-only">
            Likely start: {ends.start || 'not named'}. Likely end: {ends.end || 'not named'}.
          </p>
        </div>
      ) : (
        <p className="sr-only">
          Start: {ends.start}. End: {ends.end}.
        </p>
      )}
      <CheckSpotList spots={spots} lineOwner="OSM’s" onLookAt={onLookAt} />
      <p>Fix the line, then press Done and choose its route, direction, ends and boxes.</p>
      <p className="text-xs text-content-tertiary">
        Relation {route.id}, version {route.version}. {route.attribution}, ODbL.
      </p>
      <Button variant="secondary" label="Not from OSM" onClick={onForget} />
    </section>
  );
}
