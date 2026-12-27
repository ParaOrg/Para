import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { drawOnEachStyle, onceStyled } from '@/features/routes/map/on-style';
import type { LngLat } from '@/shared/utils/geo';

const SOURCE = 'line-preview';
const CASING = 'line-preview-casing';
const LINE = 'line-preview-line';
const LINE_PX = 5;
const CASING_PX = 8;

function showLines(map: MapLibreMap, lines: readonly (readonly LngLat[])[]): void {
  const data = {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'MultiLineString' as const, coordinates: lines.map((line) => [...line]) },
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

function hideLines(map: MapLibreMap): void {
  for (const id of [LINE, CASING]) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);
}

/**
 * A route's lines looked at before anything is drawn from them or published, in a drawn line's blue
 * over everything on the map; gone with none, or when the caller goes. One route at a time.
 * `lines` keeps its identity while they are the same.
 */
export function useLinesOnMap(
  map: MapLibreMap | null,
  lines: readonly (readonly LngLat[])[],
): void {
  useEffect(() => {
    if (!map || !lines.some((line) => line.length > 1)) return;
    const stop = drawOnEachStyle(map, () => showLines(map, lines));
    return () => {
      stop();
      onceStyled(map, () => hideLines(map));
    };
  }, [map, lines]);
}
