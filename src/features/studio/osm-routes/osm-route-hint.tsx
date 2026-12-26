import { Button } from '@/design-system/primitives/button';
import type { LngLat } from '@/shared/utils/geo';

import { CheckSpotList } from './check-spot-list';
import type { CheckSpot } from './check-spots';
import { LikelyEndsLegend } from './likely-ends-legend';
import { LineSourceHint } from './line-source-hint';
import type { OsmRoute } from './osm-route-schema';
import { osmRouteName } from './osm-route-words';
import type { EndNames } from '../drawing/end-names';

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
 * In the drawing's panel while its line came from an OSM route (Figma 72:955): which, what its ends
 * are called, and the places to check (check-spots.ts), each a button that takes the camera there.
 */
export function OsmRouteHint({ route, ends, spots, onLookAt, onForget }: OsmRouteHintProps) {
  return (
    <LineSourceHint title="From an OSM route" name={osmRouteName(route)}>
      <LikelyEndsLegend ends={ends} />
      <CheckSpotList spots={spots} lineOwner="OSM’s" onLookAt={onLookAt} />
      <p>Fix the line, then press Done and choose its route, direction, ends and hotspots.</p>
      <div>
        <Button variant="secondary" size="small" label="Not from OSM" onClick={onForget} />
      </div>
      <p>
        Relation {route.id}, version {route.version}. {route.attribution}, ODbL.
      </p>
    </LineSourceHint>
  );
}
