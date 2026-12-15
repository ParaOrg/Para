import { Button } from '@/design-system/primitives/button';
import { RouteStopSign } from '@/features/routes/cards/route-stop-sign';
import type { LngLat } from '@/shared/utils/geo';

import { CheckSpotList } from './check-spot-list';
import type { CheckSpot } from './check-spots';
import type { OsmRoute } from './osm-route-schema';
import type { EndNames } from '../drawing/drawing-ends';

interface OsmRouteHintProps {
  route: OsmRoute;
  /** The names on the drawing's Start and End flags (endNames): likely while they have a note. */
  ends: EndNames;
  spots: CheckSpot[];
  /** Takes the camera to a place to check. */
  onLookAt: (at: LngLat) => void;
  onForget: () => void;
}

/**
 * Over the Playground while a drawing came from an OSM route (Figma 5134:2797): which, a legend
 * for the Start and End flags on the drawing's ends while they are only likely ends, and the
 * places to check (check-spots.ts), each a button that takes the camera there. The flags' names
 * are said here too, for a screen reader, since the flags are only on the map. A drawing into a
 * route's empty slot has the route's own ends on its flags: no legend then, the names as they are.
 */
export function OsmRouteHint({ route, ends, spots, onLookAt, onForget }: OsmRouteHintProps) {
  const isLikely = ends.startNote !== null;
  return (
    <section
      aria-label="From an OSM route"
      className="absolute top-[calc(1rem+var(--map-safe-top))] left-4 z-10 flex max-h-[calc(100%-2rem)] w-72 max-w-[calc(100%-2rem)] flex-col gap-2 overflow-y-auto rounded-2xl bg-surface p-4 text-sm text-content-secondary shadow-lg ring-1 ring-content-primary/10"
    >
      <h2 className="text-base font-bold text-content-primary">
        From OSM: {route.name || `relation ${route.id}`}
      </h2>
      {isLikely ? (
        <div className="flex flex-col gap-1.5">
          <div aria-hidden className="flex gap-1.5">
            <RouteStopSign kind="start" />
            <RouteStopSign kind="end" />
          </div>
          <p>
            Likely ends, from OSM’s first and last stop. You choose the real ones, Origin and
            Destination, at Done.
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
