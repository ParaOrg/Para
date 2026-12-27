import { Button } from '@/design-system/primitives/button';
import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import type { OsmRoute, OsmRouteSummary } from './osm-route-schema';
import { OsmRouteSketch } from './osm-route-sketch';
import { BusySpinner } from '../common/busy-spinner';

interface OsmDrawerSketchProps {
  summary: OsmRouteSummary;
  /** The route's own file; null while it is read or when it failed. */
  route: OsmRoute | null;
  isError: boolean;
  onRetry: () => void;
}

/**
 * The route's sketch and the words under it (Figma 71:1110): the line once the route's file is
 * read, a wait while it is, and what went wrong, with Try again, when it could not be.
 */
export function OsmDrawerSketch({ summary, route, isError, onRetry }: OsmDrawerSketchProps) {
  const firstStop = route?.stops.at(0)?.name ?? '';
  const lastStop = route?.stops.at(-1)?.name ?? '';
  return (
    <>
      <div className="flex min-h-45 items-center justify-center overflow-clip rounded-xl bg-para-surface-sunken">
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
          <div role="status" className="flex flex-col items-center gap-2 text-para-icon-secondary">
            <span aria-hidden className="size-5 *:size-full">
              <BusySpinner />
            </span>
            <p className="text-sm/5 font-medium text-para-text-primary">Reading the route’s line</p>
          </div>
        )}
        {!route && isError && (
          <div role="alert" className="flex flex-col items-center gap-2 px-6 text-center">
            <span aria-hidden className="size-5 text-para-icon-danger *:size-full">
              <AlertCircleIcon />
            </span>
            <p className="text-sm/5 font-medium text-para-text-primary">
              Couldn’t read this route’s line
            </p>
            <Button variant="secondary" size="small" label="Try again" onClick={onRetry} />
          </div>
        )}
      </div>
      <p className="text-sm/5 text-para-text-secondary">
        Not to scale. Dashed is a gap between its parts. Dots are its stops.
      </p>
    </>
  );
}
