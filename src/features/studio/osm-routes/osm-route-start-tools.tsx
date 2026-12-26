import type { MapLibreMap } from 'maplibre-gl';

import { centerOf } from '@/features/routes/map/look-at';

import { CheckSpotMarks } from './check-spot-marks';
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
 * it is open and nothing is drawn, then, while a drawing from a route lasts, the dots at the
 * places to check, which its panel lists (DrawnFrom). A start the OSM routes page asks for by address begins here too.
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
        map={map}
        mapCentre={() => centerOf(map)}
        onStart={osmStart.begin}
        onClose={osmStart.closePicker}
      />
    );
  if (!isDrawing || !map) return null;
  return <CheckSpotMarks map={map} spots={osmStart.spots} />;
}
