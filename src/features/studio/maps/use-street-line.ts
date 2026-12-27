import type { FilterSpecification, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import { drawOnEachStyle, onceStyled } from '@/features/routes/map/on-style';
import type { BBox } from '@/shared/utils/geo';

/** A street a search picked: its name, and the box the whole of it lies in. */
export interface PickedStreet {
  name: string;
  box: BBox;
}

/** Where the basemap keeps its named streets. */
const BASEMAP = 'openmaptiles';
const NAMED_STREETS = 'transportation_name';
const CASING = 'search-street-casing';
const LINE = 'search-street-line';
const LINE_PX = 5;
const CASING_PX = 8;

/**
 * The street itself: its name, and crossing its box, as another town may have one of the same
 * name. Crossing and not inside: the basemap may join it to what goes on past the box.
 */
function isStreet({ name, box: [west, south, east, north] }: PickedStreet): FilterSpecification {
  const ring = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];
  return [
    'all',
    ['==', ['get', 'name'], name],
    ['<', ['distance', { type: 'Polygon', coordinates: [ring] }], 1],
  ];
}

function hideStreet(map: MapLibreMap): void {
  for (const id of [LINE, CASING]) if (map.getLayer(id)) map.removeLayer(id);
}

/**
 * The whole of the street a search picked, as a violet line (Figma 65:1704). The street files hold
 * a box and no line, so it is the basemap's own street of that name, lit up; under the first
 * label, as an area's outline is. A street the basemap has no name for keeps its pin alone.
 */
export function useStreetLine(map: MapLibreMap | null, street: PickedStreet | null): void {
  useEffect(() => {
    if (!map || !street) return;
    const show = () => {
      if (!map.getSource(BASEMAP) || map.getLayer(LINE)) return;
      const firstLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
      const line = (id: string, colour: string, width: number) =>
        map.addLayer(
          {
            id,
            type: 'line',
            source: BASEMAP,
            'source-layer': NAMED_STREETS,
            filter: isStreet(street),
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': colour, 'line-width': width },
          },
          firstLabel,
        );
      line(CASING, MAP_PAINT['Paint/casing'], CASING_PX);
      line(LINE, MAP_COLOURS['Map/Trail/mark'], LINE_PX);
    };
    const stop = drawOnEachStyle(map, show);
    return () => {
      stop();
      onceStyled(map, () => hideStreet(map));
    };
  }, [map, street]);
}
