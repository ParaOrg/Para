import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { endMarks, type EndMarkPlace } from './end-marks';
import { isIkotLine, lineEnds } from './line-ends';
import { groupPlaces } from './places';
import type { RouteStarts } from './use-route-starts';
import type { SaveTarget } from './use-save-target';
import { useRouteToEditQuery } from '../data/use-route-to-edit-query';
import { EndMark, type EndMarkKind } from '../drawing/end-mark';
import { EntryPointMarks } from '../drawing/entry-point-marks';
import { LineJoinsOnMap, type LineJoins } from '../drawing/line-joins-on-map';
import { LitPointMark } from '../drawing/lit-point-mark';
import { PickedSpot } from '../drawing/picked-spot';
import { pointNumbers } from '../drawing/point-numbers';
import { pointFacts } from '../drawing/point-rows';
import { SelectionCard } from '../drawing/selection-card';
import type { Drawing } from '../drawing/use-drawing';
import { usePointNumbers } from '../drawing/use-point-numbers';

const NO_ENDS = { start: null, end: null };

interface DrawingOnMapProps {
  map: MapLibreMap | null;
  draw: Drawing;
  saved: { directions: DirectionRow[] };
  hotspots: { hotspots: HotspotRow[] };
  /** The start pickers: a line seeded from OSM names its ends as likely ones. */
  starts: Pick<RouteStarts, 'osm' | 'isWhole'>;
  /** What the drawing saves into: a route that has ends names them and says which way it runs. */
  target: Pick<SaveTarget, 'editing' | 'parentRoute' | 'slotReversed'>;
  /** What the line may join: its own start, or the route's other way (useLoopClosing). */
  joins: LineJoins;
}

/**
 * What stands on the map over the drawing itself: A and B on the ends of a route's line, where
 * the save will put them, and the card of the point or points selected. A hotspot's outline has
 * no ends: it has the card, and a station's has its entry points too.
 */
export function DrawingOnMap({ map, draw, ...reads }: DrawingOnMapProps) {
  if (!map || !draw.drawing) return null;
  const spot = draw.picking?.spot;
  if (draw.picking) return spot ? <PickedSpot map={map} spot={spot} /> : null;
  if (draw.area) return <CornersOnMap map={map} draw={draw} />;
  return <LineOnMap map={map} draw={draw} {...reads} />;
}

function CornersOnMap({ map, draw }: { map: MapLibreMap; draw: Drawing }) {
  const { controlPoints, segments } = draw;
  const corners = useMemo(
    () => pointFacts(controlPoints, segments, { isBackward: false, isEndReached: false }),
    [controlPoints, segments],
  );
  return (
    <>
      <EntryPointMarks map={map} draw={draw} />
      <SelectionCard map={map} draw={draw} points={corners} />
    </>
  );
}

function LineOnMap({
  map,
  draw,
  saved: { directions },
  hotspots: { hotspots },
  starts,
  target: { editing, parentRoute, slotReversed },
  joins,
}: DrawingOnMapProps & { map: MapLibreMap }) {
  const { controlPoints, segments, pickedEnds } = draw;
  const places = useMemo(() => groupPlaces(hotspots), [hotspots]);
  // As the editor's own draft of the route has it, when there is one, which the form shows too.
  const approvedRoute = editing?.route ?? parentRoute;
  const route = useRouteToEditQuery(approvedRoute).data ?? approvedRoute;
  const isLoop = isIkotLine(route, draw.pickedLoop, draw.line);
  const ends = lineEnds({
    places,
    hotspots,
    directions,
    line: controlPoints,
    picked: pickedEnds,
    route,
    isReversed: editing?.reversed ?? slotReversed ?? false,
    isEdit: editing !== null,
    isWhole: starts.isWhole,
    isLoop,
  });
  // An ikot goes round: it has neither.
  const { start, end } = isLoop ? NO_ENDS : endMarks(ends, starts.osm.likelyEnds);
  const { isBackward, isEndReached } = ends;
  const points = useMemo(
    () => pointFacts(controlPoints, segments, { isBackward, isEndReached, isLoop }),
    [controlPoints, segments, isBackward, isEndReached, isLoop],
  );
  // A and B have their letter where they stand; every other point its number.
  const startIndex = start ? points.at(0)?.index : undefined;
  const endIndex = end ? points.at(-1)?.index : undefined;
  const lettered = useMemo(
    () => [startIndex, endIndex].filter((index) => index !== undefined),
    [startIndex, endIndex],
  );
  const { selected } = draw;
  const numbers = useMemo(
    () => pointNumbers({ facts: points, points: controlPoints, selected, lettered }),
    [points, controlPoints, selected, lettered],
  );
  usePointNumbers(map, numbers);
  return (
    <>
      <LitPointMark
        map={map}
        lit={draw.lit}
        points={points}
        controlPoints={controlPoints}
        lettered={lettered}
      />
      <LineJoinsOnMap map={map} draw={draw} joins={joins} hasEnd={isEndReached} />
      {start && <EndMarker map={map} kind="start" end={start} />}
      {end && <EndMarker map={map} kind="end" end={end} />}
      <SelectionCard map={map} draw={draw} points={points} />
    </>
  );
}

interface EndMarkerProps {
  map: MapLibreMap;
  kind: EndMarkKind;
  end: EndMarkPlace;
}

function EndMarker({ map, kind, end }: EndMarkerProps) {
  const el = useMarkerElement('drawing-end', 'pointer-events-none');
  useMapMarker(map, el, end.at);
  // Said on the marker for the suites: which end, and its name.
  useEffect(() => {
    el.setAttribute('data-end', kind);
    el.setAttribute('data-name', end.name);
  }, [el, kind, end.name]);
  return createPortal(<EndMark kind={kind} name={end.name} note={end.note} />, el);
}
