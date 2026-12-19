import type { GeoJSONSource, LineLayerSpecification, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { MAP_COLOURS } from '@/design-system/foundation/map-colours';
import { lineLength, sliceLine, type LngLat } from '@/shared/utils/geo';

import { LAYERS, useLayerReady } from './layers';
import { useMapMarker, useMarkerElement } from './use-map-marker';
import { useStreetWalk, type WalkEnds } from './use-street-walk';
import { hotspotLabel, type Hotspot } from '../model/hotspots';
import { walkMinutes, walkTimeWords } from '../model/walk-time';

const SRC = 'walk-to-board';
const LAYER = 'walk-to-board-line';
/** The dots' size and the step from one to the next, in px: a dash of nothing with round caps is a dot. */
const DOT_PX = 5;
const STEP_PX = 10;
/** The straight line drawn when no walk along the streets is found: lighter, a look for now. */
const STRAIGHT_OPACITY = 0.45;

/**
 * The walk's dots: the contributor page's walked colour (Map/Trail/lakad), as a walk is drawn
 * there. A look for now, until the owner designs it.
 */
const WALK_LAYER = {
  id: LAYER,
  type: 'line',
  source: SRC,
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: {
    'line-color': MAP_COLOURS['Map/Trail/lakad'],
    'line-width': DOT_PX,
    'line-dasharray': [0, STEP_PX / DOT_PX],
  },
} as const satisfies LineLayerSpecification;

interface WalkToBoardProps {
  map: MapLibreMap;
  /** Where the walk starts and ends (useFromYou's), or null: nothing drawn. */
  ends: WalkEnds | null;
  /** The place it is boarded at, named in the words read out; null: on the road. */
  place: Hotspot | null;
}

/**
 * The walk to a route opened from Routes near: a dotted line from where the list was measured to
 * where the route is boarded, along the streets once they are found (useStreetWalk), else
 * straight and lighter, under the routes so the line it meets reads over its end, and
 * its time in words at its middle. Its source is added as the first walk comes and kept, empty,
 * after: a basemap switch carries it over (basemap.ts). A screen reader hears it all as words
 * (walkWords), the map's drawing being for the eye alone.
 */
export function WalkToBoard({ map, ends, place }: WalkToBoardProps) {
  const walk = useStreetWalk(map, ends);
  // Under the routes' rim, which is there once the routes' layers are (useLayerReady).
  const routesReady = useLayerReady(map, LAYERS.routesCasing);
  useEffect(() => {
    if (!routesReady || (!walk && !map.getSource(SRC))) return;
    if (!map.getSource(SRC)) {
      map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer(WALK_LAYER, LAYERS.routesCasing);
    }
    map.setPaintProperty(LAYER, 'line-opacity', walk?.isStraight ? STRAIGHT_OPACITY : 1);
    const coordinates = walk ? [...walk.line] : [];
    map.getSource<GeoJSONSource>(SRC)?.setData({
      type: 'FeatureCollection',
      features:
        coordinates.length > 1
          ? [
              {
                type: 'Feature',
                // Why a walk is straight, read off the map when it is looked into.
                properties: { straightBecause: walk?.straightBecause ?? null },
                geometry: { type: 'LineString', coordinates },
              },
            ]
          : [],
    });
  }, [map, walk, routesReady]);
  const isDrawn = !!walk && walk.line.length >= 2;
  const words = walk ? walkTimeWords(walkMinutes(walk.metres)) : '';
  return (
    <>
      {/* Always there, so a walk coming in is announced; empty with none. Filled once the streets
      have been looked at, so it is read out once, with the time of the walk that stays. */}
      <p className="sr-only" role="status">
        {isDrawn && walk.hasLooked && walkWords(words, place)}
      </p>
      {walk && isDrawn && <WalkTime map={map} at={middleOf(walk.line)} words={words} />}
    </>
  );
}

/**
 * The walk read out: its time and where it ends, the place or, for a route flagged down anywhere,
 * the road. Placeholder words, until the owner writes them.
 */
function walkWords(time: string, place: Hotspot | null): string {
  return `${time} to board ${place ? `at ${hotspotLabel(place)}` : 'on the road'}`;
}

const middleOf = (line: readonly LngLat[]): LngLat =>
  sliceLine(line, 0, lineLength(line) / 2).at(-1) ?? line[0];

interface WalkTimeProps {
  map: MapLibreMap;
  at: LngLat;
  words: string;
}

/** The walk's time at its middle, in a plain pill: a look for now, until the owner designs it. */
function WalkTime({ map, at, words }: WalkTimeProps) {
  const el = useMarkerElement('walk-time', 'pointer-events-none');
  useMapMarker(map, el, at, { anchor: 'center' });
  return createPortal(
    <span className="flex rounded-full bg-surface px-2 py-1 font-sn-pro text-sm/5 font-medium whitespace-nowrap text-content-primary shadow-sm">
      {words}
    </span>,
    el,
  );
}
