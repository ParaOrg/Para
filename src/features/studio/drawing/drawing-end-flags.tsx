import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';

import { DrawingEndFlag, type DrawingEndKind } from './drawing-end-flag';
import {
  drawingEnds,
  endNames,
  type DrawingEnd,
  type LikelyEnds,
  type TravelEnds,
} from './drawing-ends';
import type { Drawing } from './use-drawing';

interface DrawingEndFlagsProps {
  map: MapLibreMap | null;
  draw: Pick<Drawing, 'drawing' | 'area' | 'line' | 'controlPoints'>;
  /** The start pickers: an OSM start names the ends as likely ones. */
  starts: { osm: { likelyEnds: LikelyEnds | null } };
  /** What the drawing saves into: a route that has ends names them and says which way it runs. */
  target: { travelEnds: TravelEnds | null };
}

/**
 * A Start and an End flag on the ends of every route being drawn, where the save will put them
 * (drawing-ends.ts), following the line while it is edited. Not while a hotspot's box is traced:
 * a box has no ends.
 */
export function DrawingEndFlags({ map, draw, starts, target }: DrawingEndFlagsProps) {
  if (!map || !draw.drawing || draw.area) return null;
  const names = endNames(target.travelEnds, starts.osm.likelyEnds);
  // Before the router answers, the line is still only its points.
  const line = draw.line.length > 0 ? draw.line : draw.controlPoints;
  const { start, end } = drawingEnds(line, target.travelEnds, names);
  return (
    <>
      {start && <EndFlagMarker map={map} kind="start" end={start} />}
      {end && <EndFlagMarker map={map} kind="end" end={end} />}
    </>
  );
}

/**
 * How far above the point the flag's pill stands: its pointer's 11 past the pill
 * (RouteLineEndingsLabel), the drawn point's 8.5 radius with its rim (draw-layers.ts), and 2
 * between them.
 */
const LIFT_PX = 21.5;

interface EndFlagMarkerProps {
  map: MapLibreMap;
  kind: DrawingEndKind;
  end: DrawingEnd;
}

function EndFlagMarker({ map, kind, end }: EndFlagMarkerProps) {
  const el = useMarkerElement('drawing-end-flag', 'pointer-events-none');
  useMapMarker(map, el, end.at, { anchor: 'bottom', offset: [0, -LIFT_PX] });
  // Said on the marker for the suites: which end, and its name.
  useEffect(() => {
    el.setAttribute('data-end', kind);
    el.setAttribute('data-name', end.name);
  }, [el, kind, end.name]);
  return createPortal(<DrawingEndFlag kind={kind} name={end.name} note={end.note} />, el);
}
