import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { LAYERS, useLayerReady } from '@/features/routes/map/layers';
import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { LngLat } from '@/shared/utils/geo';

import { isGeoJSON } from './draw-layers';
import { openGaps, type LoopGap, type OutboundLine } from './loop-closing';
import { MAP_LABEL } from './map-label';
import { formatDistance } from './toolbar-text';

const GAP_SRC = 'draw-gaps';
/** Between the gap and its label, in pixels. */
const LABEL_ROOM = 12;

function addGapLayers(map: MapLibreMap): void {
  map.addSource(GAP_SRC, { type: 'geojson', data: gapLines([]) });
  const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
  map.addLayer(
    {
      id: 'draw-gap-casing',
      type: 'line',
      source: GAP_SRC,
      layout,
      paint: { 'line-color': MAP_PAINT['Paint/casing'], 'line-width': 6 },
    },
    LAYERS.drawCasing,
  );
  map.addLayer(
    {
      id: 'draw-gap-dots',
      type: 'line',
      source: GAP_SRC,
      layout,
      paint: {
        'line-color': STUDIO_PAINT['Paint/draw-gap'],
        'line-width': 4,
        'line-dasharray': [0, 2],
      },
    },
    LAYERS.drawCasing,
  );
}

const gapLines = (gaps: readonly LoopGap[]) => ({
  type: 'FeatureCollection' as const,
  features: gaps.map(({ from, to }) => ({
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates: [from, to] },
  })),
});

interface ReturnGapsProps {
  map: MapLibreMap;
  /** The route's other way, already drawn. */
  outbound: OutboundLine;
  /** The return trip's points. */
  line: readonly LngLat[];
  /** The return trip has reached where it ends: its last point is measured too. */
  hasEnd: boolean;
}

/**
 * Where a return trip does not meet the route's other way: a dotted line from that way's end to
 * the return trip's, and how far it is (the studio's Figma, D8). It says it and blocks nothing.
 */
export function ReturnGaps({ map, outbound, line, hasEnd }: ReturnGapsProps) {
  const isReady = useLayerReady(map, LAYERS.drawCasing);
  const gaps = useMemo(() => openGaps(outbound, line, hasEnd), [outbound, line, hasEnd]);

  useEffect(() => {
    if (!isReady) return;
    if (!map.getSource(GAP_SRC)) addGapLayers(map);
    const setLines = (data: ReturnType<typeof gapLines>) => {
      const source = map.getSource(GAP_SRC);
      if (isGeoJSON(source)) source.setData(data);
    };
    setLines(gapLines(gaps));
    return () => setLines(gapLines([]));
  }, [map, isReady, gaps]);

  return gaps.map((gap) => {
    // Beside the gap, on the side the return trip's own point is not.
    const isRight = gap.to[0] <= gap.from[0];
    return <GapLabel key={`${gap.end}-${isRight}`} map={map} gap={gap} isRight={isRight} />;
  });
}

interface GapLabelProps {
  map: MapLibreMap;
  gap: LoopGap;
  isRight: boolean;
}

function GapLabel({ map, gap: { from, to, metres }, isRight }: GapLabelProps) {
  const el = useMarkerElement('draw-gap', 'pointer-events-none');
  const at = useMemo((): LngLat => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], [from, to]);
  useMapMarker(map, el, at, {
    anchor: isRight ? 'left' : 'right',
    offset: [isRight ? LABEL_ROOM : -LABEL_ROOM, 0],
  });
  // The panel says it in words, for a screen reader too.
  return createPortal(
    <span aria-hidden className={MAP_LABEL}>
      {formatDistance(metres)}
    </span>,
    el,
  );
}
