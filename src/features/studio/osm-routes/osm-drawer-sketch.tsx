import { Button } from '@/design-system/primitives/button';

import type { OsmRoute, OsmRouteSummary } from './osm-route-schema';
import { OsmRouteSketch } from './osm-route-sketch';

interface OsmDrawerSketchProps {
  summary: OsmRouteSummary;
  /** The route's own file; null while it is read or when it failed. */
  route: OsmRoute | null;
  isError: boolean;
  onRetry: () => void;
}

/**
 * The drawer's sketch and the words under it (4998:3600): the line once the route's file is read,
 * grey while it is, and what went wrong, with Try again, when it could not be.
 */
export function OsmDrawerSketch({ summary, route, isError, onRetry }: OsmDrawerSketchProps) {
  const firstStop = route?.stops.at(0)?.name ?? '';
  const lastStop = route?.stops.at(-1)?.name ?? '';
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-h-47.5 items-center justify-center overflow-clip rounded-xl bg-bg-fill-secondary">
        {route && (
          <OsmRouteSketch
            line={route.line}
            gaps={route.gaps.map((gap) => gap.after)}
            stops={route.stops.map((stop) => stop.point)}
            startName={firstStop || summary.from}
            endName={lastStop || summary.to}
          />
        )}
        {!route && !isError && (
          <p role="status" className="sr-only">
            Reading the route’s line
          </p>
        )}
        {!route && isError && (
          <div role="alert" className="flex flex-col items-center gap-2 px-6 text-center">
            <p className="text-sm/5 font-semibold text-text-primary">
              Couldn’t read this route’s line
            </p>
            <Button variant="secondary" size="small" label="Try again" onClick={onRetry} />
          </div>
        )}
      </div>
      <p className="text-xs/4 text-text-tertiary">
        Sketch of the OSM relation, not to scale. Dashed = a gap between its ways. Dots are its
        stops; Start and End are its first and last stop.
      </p>
    </div>
  );
}
