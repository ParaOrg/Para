import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';

import { MinusSign, PlusSign } from '../common/map-signs';
import { MAP_TOOL_CARD, MapTool } from '../common/map-tool';

interface ZoomToolsProps {
  map: MapLibreMap | null;
}

/** Closer and further, on one card. Each rests where the map goes no closer, or no further. */
export function ZoomTools({ map }: ZoomToolsProps) {
  const [at, setAt] = useState<'closest' | 'furthest' | null>(null);
  useEffect(() => {
    if (!map) return;
    const read = () => {
      const zoom = map.getZoom();
      setAt(zoom >= map.getMaxZoom() ? 'closest' : zoom <= map.getMinZoom() ? 'furthest' : null);
    };
    read();
    map.on('zoomend', read);
    return () => {
      map.off('zoomend', read);
    };
  }, [map]);

  return (
    <div className={MAP_TOOL_CARD}>
      <MapTool
        icon={<PlusSign />}
        label="Zoom in"
        // Kept in the keyboard's reach at the limit, so the focus is not dropped by a press.
        aria-disabled={at === 'closest' || undefined}
        disabled={!map}
        onClick={() => map?.zoomIn()}
      />
      <MapTool
        icon={<MinusSign />}
        label="Zoom out"
        aria-disabled={at === 'furthest' || undefined}
        disabled={!map}
        onClick={() => map?.zoomOut()}
      />
    </div>
  );
}
