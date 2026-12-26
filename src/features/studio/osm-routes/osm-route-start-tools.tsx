import type { MapLibreMap } from 'maplibre-gl';

import { lookAt } from '@/features/routes/map/look-at';

import { CheckSpotMarks } from './check-spot-marks';
import { OsmRouteHint } from './osm-route-hint';
import { OsmRoutePicker } from './osm-route-picker';
import type { OsmRouteStart } from './use-osm-route-start';
import { useOsmStartFromAddress } from './use-osm-start-from-address';

interface OsmRouteStartToolsProps {
  map: MapLibreMap | null;
  osmStart: OsmRouteStart;
  isDrawing: boolean;
  /** Says something in the Playground's toast. */
  setNotice: (notice: { kind: 'problem'; text: string } | null) => void;
}

/** Said when the OSM routes page asked for a start whose route file could not be read. */
const START_FAILED =
  'Couldn’t read that OSM route. Check your connection, then start it again from OSM routes.';

/**
 * "Start from OSM route" over the Playground (.scratch/osm-route-start/plan.md): the picker while
 * it is open and nothing is drawn, then, while a drawing from a route lasts, its hint and the dots
 * at the places to check. A start the OSM routes page asks for by address begins here too.
 */
export function OsmRouteStartTools({
  map,
  osmStart,
  isDrawing,
  setNotice,
}: OsmRouteStartToolsProps) {
  useOsmStartFromAddress(map, osmStart, () => setNotice({ kind: 'problem', text: START_FAILED }));
  if (!isDrawing && osmStart.isPickerOpen)
    return (
      <OsmRoutePicker
        key={osmStart.slot?.routeId ?? 'new'}
        mapCentre={() => {
          if (!map) return null;
          const { lng, lat } = map.getCenter();
          return [lng, lat];
        }}
        onStart={osmStart.begin}
        onClose={osmStart.closePicker}
      />
    );
  if (!isDrawing || !osmStart.route || !osmStart.ends) return null;
  return (
    <>
      <OsmRouteHint
        route={osmStart.route}
        ends={osmStart.ends}
        spots={osmStart.spots}
        onLookAt={(at) => lookAt(map, at)}
        onForget={osmStart.forget}
      />
      {map && <CheckSpotMarks map={map} spots={osmStart.spots} />}
    </>
  );
}
