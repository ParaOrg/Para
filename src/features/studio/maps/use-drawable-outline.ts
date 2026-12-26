import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

import type { AreaOutlineGeometry } from '@/features/routes/published/area-file-schema';

/**
 * `outline` once the map can take it. A pick moves the camera, and an outline read while the new
 * view's tiles are still coming finds a map that says its style is not loaded: useAreaOutline then
 * waits for a style to load, which never comes. Held back until the tiles are in, it is drawn.
 */
export function useDrawableOutline(
  map: MapLibreMap | null,
  outline: AreaOutlineGeometry | null,
): AreaOutlineGeometry | null {
  const [drawable, setDrawable] = useState<AreaOutlineGeometry | null>(null);
  useEffect(() => {
    if (!map || !outline) return;
    const letGo = () => {
      map.off('idle', take);
      map.off('sourcedata', take);
    };
    const take = () => {
      if (!map.isStyleLoaded()) return;
      letGo();
      // Drawn within this event: by the next the map may be reading tiles again.
      flushSync(() => setDrawable(outline));
    };
    map.on('idle', take);
    map.on('sourcedata', take);
    // A map already at rest says so again.
    map.triggerRepaint();
    return letGo;
  }, [map, outline]);
  return drawable === outline ? drawable : null;
}
