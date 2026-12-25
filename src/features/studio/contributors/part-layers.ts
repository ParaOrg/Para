import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import { MAP_COLOURS } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { firstLayerOfType } from '@/features/routes/map/layers';
import { litWidth } from '@/features/routes/map/line-style';
import type { LngLat } from '@/shared/utils/geo';

import { ARROWS_LAYOUT, HALO_EXTRA, setOpenedPale } from './opened-layers';
import { HINTOS, isKind, PLACES } from './pin-layers';

/* The part being taken of a ride (5459:8983): at full strength on a band, over the line left pale. */

const SOURCE = 'studio-contribution-part';
const HALO = 'studio-contribution-part-band';
const LINE = 'studio-contribution-part-line';
const ARROWS = 'studio-contribution-part-arrows';
const LAYERS = [ARROWS, LINE, HALO] as const;
const ROUND = { 'line-cap': 'round', 'line-join': 'round' } as const;

const partData = (line: readonly LngLat[]) => ({
  type: 'Feature' as const,
  properties: {},
  geometry: { type: 'LineString' as const, coordinates: line.map((at) => [...at]) },
});

/** Adds the part's source and layers, over the recording's line and under its pins. */
export function addPart(map: MapLibreMap): void {
  const source = SOURCE;
  const before = firstLayerOfType(map, 'symbol');
  map.addSource(source, { type: 'geojson', data: partData([]) });
  const line = (id: string, color: string, extra: number) =>
    map.addLayer(
      {
        id,
        type: 'line',
        source,
        layout: ROUND,
        paint: { 'line-color': color, 'line-width': litWidth(extra) },
      },
      before,
    );
  line(HALO, STUDIO_PAINT['Paint/recording-ride-halo'], HALO_EXTRA);
  line(LINE, MAP_COLOURS['Map/Trail/sakay'], 0);
  map.addLayer(
    { id: ARROWS, type: 'symbol', source, layout: ARROWS_LAYOUT },
    map.getLayer(PLACES) ? PLACES : undefined,
  );
  setOpenedPale(map, true);
}

/** Draws the part, and of the hintos those in it alone: one left out would seem to come along. */
export function setPart(map: MapLibreMap, line: readonly LngLat[], keys: readonly string[]): void {
  map.getSource<GeoJSONSource>(SOURCE)?.setData(partData(line));
  if (map.getLayer(HINTOS))
    map.setFilter(HINTOS, ['all', isKind('hinto'), ['in', ['get', 'key'], ['literal', [...keys]]]]);
}

/** Takes the part off again, and gives the recording its line and its hintos back. */
export function removePart(map: MapLibreMap): void {
  for (const id of LAYERS) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);
  setOpenedPale(map, false);
  if (map.getLayer(HINTOS)) map.setFilter(HINTOS, isKind('hinto'));
}
