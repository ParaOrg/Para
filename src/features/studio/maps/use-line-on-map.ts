import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import type { LngLat } from '@/shared/utils/geo';

import { drawOnEachStyle, onceStyled } from '../contributors/on-style';

const SOURCE = 'line-preview';
const CASING = 'line-preview-casing';
const LINE = 'line-preview-line';
const LINE_PX = 5;
const CASING_PX = 8;

function showLine(map: MapLibreMap, line: readonly LngLat[]): void {
  const data = {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates: [...line] },
  };
  const source = map.getSource<GeoJSONSource>(SOURCE);
  if (source) {
    source.setData(data);
    return;
  }
  map.addSource(SOURCE, { type: 'geojson', data });
  const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
  const layer = (id: string, colour: string, width: number) =>
    map.addLayer({
      id,
      type: 'line',
      source: SOURCE,
      layout,
      paint: { 'line-color': colour, 'line-width': width },
    });
  layer(CASING, MAP_PAINT['Paint/casing'], CASING_PX);
  layer(LINE, STUDIO_PAINT['Paint/draw-line'], LINE_PX);
}

function hideLine(map: MapLibreMap): void {
  for (const id of [LINE, CASING]) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);
}

/**
 * A line looked at before anything is drawn from it, in a drawn line's blue over everything on the
 * map; gone when null, or when the caller goes. One at a time.
 */
export function useLineOnMap(map: MapLibreMap | null, line: readonly LngLat[] | null): void {
  useEffect(() => {
    if (!map || !line || line.length < 2) return;
    const stop = drawOnEachStyle(map, () => showLine(map, line));
    return () => {
      stop();
      onceStyled(map, () => hideLine(map));
    };
  }, [map, line]);
}
