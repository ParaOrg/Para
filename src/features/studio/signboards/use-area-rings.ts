import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';

import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { drawOnEachStyle, onceStyled } from '@/features/routes/map/on-style';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { LngLat } from '@/shared/utils/geo';

import { areaRing } from './area-ring';
import { areaBoxes } from './signboard-places';
import { groupPlaces } from '../panels/places';

const SOURCE = 'signboard-areas';
const FILL = 'signboard-areas-fill';
const LINE = 'signboard-areas-line';

const polygonsOf = (rings: readonly LngLat[][]) => ({
  type: 'Feature' as const,
  properties: {},
  geometry: { type: 'MultiPolygon' as const, coordinates: rings.map((ring) => [ring]) },
});

/** Under the basemap's first label, so under the routes and the hotspots' boxes too. */
function showRings(map: MapLibreMap, rings: readonly LngLat[][]): void {
  const source = map.getSource<GeoJSONSource>(SOURCE);
  if (source) {
    source.setData(polygonsOf(rings));
    return;
  }
  map.addSource(SOURCE, { type: 'geojson', data: polygonsOf(rings) });
  const firstLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
  map.addLayer(
    {
      id: FILL,
      type: 'fill',
      source: SOURCE,
      paint: { 'fill-color': STUDIO_PAINT['Paint/signboard-area'], 'fill-opacity': 0.1 },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: LINE,
      type: 'line',
      source: SOURCE,
      paint: {
        'line-color': STUDIO_PAINT['Paint/signboard-area'],
        'line-width': 2,
        'line-dasharray': [3, 2],
      },
    },
    firstLabel,
  );
}

function hideRings(map: MapLibreMap): void {
  for (const id of [LINE, FILL]) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);
}

/** Outlines on the map each whole area the chosen hotspots belong to (Figma 171:2434). */
export function useAreaRings(
  map: MapLibreMap | null,
  chosenIds: readonly string[],
  hotspots: readonly HotspotRow[],
): void {
  const rings = useMemo(
    () =>
      groupPlaces(areaBoxes(chosenIds, hotspots)).flatMap((place) => {
        const ring = areaRing(place.boxes);
        return ring ? [ring] : [];
      }),
    [chosenIds, hotspots],
  );
  useEffect(() => {
    if (!map || rings.length === 0) return;
    const stop = drawOnEachStyle(map, () => showRings(map, rings));
    return () => {
      stop();
      onceStyled(map, () => hideRings(map));
    };
  }, [map, rings]);
}
