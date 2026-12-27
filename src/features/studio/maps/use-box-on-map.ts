import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { drawOnEachStyle, onceStyled } from '@/features/routes/map/on-style';
import type { Hotspot } from '@/features/routes/model/hotspots';

const SOURCE = 'draft-box';
const FILL = 'draft-box-fill';
const EDGE = 'draft-box-edge';
/** Dash and gap, in line widths: a draft's edge, as its line is. */
const DRAFT_DASH = [2, 2];

const COLOUR = {
  terminal: STUDIO_PAINT['Paint/draw-terminal'],
  hintuan: STUDIO_PAINT['Paint/draw-hintuan'],
} satisfies Record<Hotspot['kind'], string>;

function showBox(map: MapLibreMap, area: NonNullable<Hotspot['area']>, colour: string): void {
  if (map.getSource(SOURCE)) return;
  const data = { type: 'Feature' as const, properties: {}, geometry: area };
  map.addSource(SOURCE, { type: 'geojson', data });
  map.addLayer({
    id: FILL,
    type: 'fill',
    source: SOURCE,
    paint: { 'fill-color': colour, 'fill-opacity': 0.2 },
  });
  map.addLayer({
    id: EDGE,
    type: 'line',
    source: SOURCE,
    paint: { 'line-color': colour, 'line-width': 2, 'line-dasharray': DRAFT_DASH },
  });
}

function hideBox(map: MapLibreMap): void {
  for (const id of [EDGE, FILL]) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);
}

/** A drafted place's box on the map while its card is open, in its kind's colour. One at a time. */
export function useBoxOnMap(map: MapLibreMap | null, { area, kind }: Hotspot): void {
  useEffect(() => {
    if (!map || !area) return;
    const stop = drawOnEachStyle(map, () => showBox(map, area, COLOUR[kind]));
    return () => {
      stop();
      onceStyled(map, () => hideBox(map));
    };
  }, [map, area, kind]);
}
