import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

/**
 * Move's arrow, or the crosshair a click adds a point under, as the tool
 * changes: only the cursor at rest, never one a hover or a drag set
 * (use-draw-events.ts owns the cursor, and clears it when drawing ends).
 */
export function useRestCursor(map: MapLibreMap | null, drawing: boolean, moving: boolean): void {
  useEffect(() => {
    const canvas = map?.getCanvas();
    if (!canvas || !drawing) return;
    if (canvas.style.cursor === 'crosshair' || canvas.style.cursor === 'default')
      canvas.style.cursor = moving ? 'default' : 'crosshair';
  }, [map, drawing, moving]);
}
